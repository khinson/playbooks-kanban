import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "./db";
import {
  downloadPlaybookDeliverables,
  pollPlaybookStatus,
  triggerPlaybook,
  type PlaybookFileBlob,
} from "./playbook-client";
import { TERMINAL_STATUSES, type RunStatus } from "./types";
import {
  readDeclaredInputs,
  readInputMapping,
  resolvePlaybookInputs,
} from "./input-mapper";
import { deliverablesDir, extractZipToRunDir } from "./deliverable-extractor";

const POLL_FALLBACK_SECONDS = 15;
const MAX_POLL_ATTEMPTS = 600;
const MAX_DOWNLOAD_ATTEMPTS = 240;

const inflight = new Map<string, Promise<void>>();

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function setRun(
  runId: string,
  data: Parameters<typeof prisma.playbookRun.update>[0]["data"],
) {
  await prisma.playbookRun.update({ where: { id: runId }, data });
}

export async function startRunForTask(opts: {
  taskId: string;
  triggerKind?: "auto" | "manual";
}): Promise<{ runId: string }> {
  const task = await prisma.task.findUnique({
    where: { id: opts.taskId },
    include: { board: true, column: { include: { columnPlaybook: true } } },
  });
  if (!task) throw new Error("Task not found");
  const cp = task.column.columnPlaybook;
  if (!cp) throw new Error("Column has no playbook assigned");

  const run = await prisma.playbookRun.create({
    data: {
      taskId: task.id,
      columnPlaybookId: cp.id,
      status: "pending",
      triggerKind: opts.triggerKind ?? "auto",
    },
  });

  const promise = executeRun(run.id).finally(() => {
    inflight.delete(run.id);
  });
  inflight.set(run.id, promise);
  promise.catch((err) => {
    console.error(`[run-worker] run ${run.id} crashed:`, err);
  });
  return { runId: run.id };
}

async function executeRun(runId: string): Promise<void> {
  const run = await prisma.playbookRun.findUnique({
    where: { id: runId },
    include: {
      columnPlaybook: { include: { playbook: true, column: true } },
      task: { include: { board: true } },
    },
  });
  if (!run) throw new Error(`Run ${runId} disappeared`);

  const declared = readDeclaredInputs(run.columnPlaybook.playbook.declaredInputsJson);
  const mapping = readInputMapping(run.columnPlaybook.inputMappingJson);
  const resolved = resolvePlaybookInputs(declared, mapping, {
    task: run.task,
    column: run.columnPlaybook.column,
    boardName: run.task.board.name,
  });

  if (resolved.missingRequired.length > 0) {
    await setRun(runId, {
      status: "error" satisfies RunStatus,
      error: `Missing required inputs: ${resolved.missingRequired.join(", ")}`,
      completedAt: new Date(),
    });
    return;
  }

  let attachments: PlaybookFileBlob[] = [];
  try {
    attachments = await loadFileAttachments(resolved.fileAttachments);
  } catch (err) {
    await setRun(runId, {
      status: "error" satisfies RunStatus,
      error: err instanceof Error ? err.message : String(err),
      completedAt: new Date(),
    });
    return;
  }

  let trigger;
  try {
    trigger = await triggerPlaybook(
      run.columnPlaybook.playbook,
      resolved.inputs,
      attachments,
    );
  } catch (err) {
    await setRun(runId, {
      status: "error" satisfies RunStatus,
      error: err instanceof Error ? err.message : String(err),
      completedAt: new Date(),
    });
    return;
  }

  await setRun(runId, {
    threadId: trigger.thread_id,
    status: "running" satisfies RunStatus,
    startedAt: new Date(),
  });

  let finalStatus: RunStatus = "running";
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    try {
      const { body, retryAfterSeconds } = await pollPlaybookStatus(
        run.columnPlaybook.playbook,
        trigger.thread_id,
      );
      const status = body.status as RunStatus;
      if (TERMINAL_STATUSES.has(status)) {
        finalStatus = status;
        await setRun(runId, {
          status,
          error: body.error ?? null,
          completedAt: status === "completed" ? null : new Date(),
        });
        break;
      }
      await setRun(runId, { status: "running" satisfies RunStatus });
      await delay(retryAfterSeconds * 1000);
    } catch (err) {
      await setRun(runId, {
        status: "error" satisfies RunStatus,
        error: err instanceof Error ? err.message : String(err),
        completedAt: new Date(),
      });
      return;
    }
  }

  if (finalStatus !== "completed") {
    await setRun(runId, { completedAt: new Date() });
    return;
  }

  for (let attempt = 0; attempt < MAX_DOWNLOAD_ATTEMPTS; attempt++) {
    try {
      const result = await downloadPlaybookDeliverables(
        run.columnPlaybook.playbook,
        trigger.thread_id,
      );
      if (result.kind === "pending") {
        await delay(result.retryAfterSeconds * 1000);
        continue;
      }
      if (result.kind === "json") {
        await setRun(runId, {
          status: "completed" satisfies RunStatus,
          outputsJson: JSON.stringify(result.body),
          completedAt: new Date(),
        });
        return;
      }
      const dir = deliverablesDir();
      await ensureDir(dir);
      const filePath = path.join(dir, `${runId}.zip`);
      await fs.writeFile(filePath, result.buffer);

      let manifestJson: string | null = null;
      try {
        const extracted = await extractZipToRunDir(runId, result.buffer);
        manifestJson = extracted.manifestJson;
        if (extracted.files.length > 0) {
          await prisma.runFile.createMany({ data: extracted.files });
        }
      } catch (err) {
        console.warn(`[run-worker] failed to extract zip for ${runId}`, err);
      }

      await setRun(runId, {
        status: "completed" satisfies RunStatus,
        deliverablesPath: filePath,
        manifestJson,
        completedAt: new Date(),
      });
      return;
    } catch (err) {
      await setRun(runId, {
        status: "error" satisfies RunStatus,
        error: err instanceof Error ? err.message : String(err),
        completedAt: new Date(),
      });
      return;
    }
  }

  await setRun(runId, {
    status: "error" satisfies RunStatus,
    error: "Timed out waiting for deliverables",
    completedAt: new Date(),
  });
}

async function loadFileAttachments(
  refs: { inputId: string; uploadId: string; filename: string }[],
): Promise<PlaybookFileBlob[]> {
  if (refs.length === 0) return [];
  const blobs: PlaybookFileBlob[] = [];
  for (const ref of refs) {
    const upload = await prisma.upload.findUnique({
      where: { id: ref.uploadId },
    });
    if (!upload) {
      throw new Error(
        `File input "${ref.inputId}" references missing upload ${ref.uploadId}`,
      );
    }
    let data: Buffer;
    try {
      data = await fs.readFile(upload.storagePath);
    } catch (err) {
      throw new Error(
        `Failed to read upload for input "${ref.inputId}" (${upload.filename}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
    blobs.push({
      filename: ref.filename,
      mimetype: upload.mimetype,
      data,
    });
  }
  return blobs;
}
