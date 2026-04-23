import type { Column, Task } from "@prisma/client";
import { safeParse } from "./utils";
import {
  isFileFieldValue,
  type DeclaredInput,
  type InputMapping,
  type MappingEntry,
  type TaskMetaKey,
} from "./types";
import type { PlaybookInput } from "./playbook-client";

interface MapContext {
  task: Task;
  column: Pick<Column, "id" | "name">;
  boardName: string;
}

export interface FileAttachmentRef {
  inputId: string;
  uploadId: string;
  /**
   * The filename (unique within the request) used both as the multipart
   * part name and in the `file:<name>` reference in the inputs payload.
   */
  filename: string;
}

type ResolvedValue =
  | { kind: "scalar"; value: unknown }
  | { kind: "file"; uploadId: string; originalFilename: string };

export function readDeclaredInputs(json: string | null | undefined): DeclaredInput[] {
  return safeParse<DeclaredInput[]>(json, []);
}

export function readInputMapping(json: string | null | undefined): InputMapping {
  return safeParse<InputMapping>(json, {});
}

function readFieldValues(task: Task): Record<string, unknown> {
  return safeParse<Record<string, unknown>>(task.fieldValuesJson, {});
}

function getMetaValue(ctx: MapContext, metaKey: TaskMetaKey | undefined): string {
  switch (metaKey) {
    case "id":
      return ctx.task.id;
    case "code":
      return ctx.task.code;
    case "title":
      return ctx.task.title;
    case "description":
      return ctx.task.description ?? "";
    case "columnName":
      return ctx.column.name;
    case "boardName":
      return ctx.boardName;
    default:
      return "";
  }
}

function resolveValue(
  declared: DeclaredInput,
  entry: MappingEntry | undefined,
  ctx: MapContext,
): ResolvedValue | undefined {
  if (!entry || entry.kind === "unset") return undefined;

  if (declared.type === "file") {
    if (entry.kind !== "field" || !entry.fieldKey) return undefined;
    const values = readFieldValues(ctx.task);
    const raw = values[entry.fieldKey];
    if (!isFileFieldValue(raw)) return undefined;
    return {
      kind: "file",
      uploadId: raw.uploadId,
      originalFilename: raw.filename,
    };
  }

  if (entry.kind === "literal") {
    if (entry.literal == null || entry.literal === "") return undefined;
    return { kind: "scalar", value: coerce(entry.literal, declared.type) };
  }
  if (entry.kind === "taskMeta") {
    const v = getMetaValue(ctx, entry.metaKey);
    if (!v) return undefined;
    return { kind: "scalar", value: coerce(v, declared.type) };
  }
  if (entry.kind === "field") {
    const values = readFieldValues(ctx.task);
    if (!entry.fieldKey) return undefined;
    const raw = values[entry.fieldKey];
    if (raw == null || raw === "") return undefined;
    // A non-file declared input mapped to a file-typed field: upload the file
    // and reference it by filename anyway. This is more useful than sending a
    // value WRITER can't resolve.
    if (isFileFieldValue(raw)) {
      return {
        kind: "file",
        uploadId: raw.uploadId,
        originalFilename: raw.filename,
      };
    }
    return { kind: "scalar", value: coerce(raw, declared.type) };
  }
  return undefined;
}

function coerce(value: unknown, _type: DeclaredInput["type"]): unknown {
  return typeof value === "string" ? value : String(value);
}

export interface ResolvedInputs {
  inputs: PlaybookInput[];
  fileAttachments: FileAttachmentRef[];
  missingRequired: string[];
}

function sanitizeForMultipart(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const cleaned = base.replace(/[^\w.\- ]+/g, "_").trim();
  return cleaned || "file";
}

/**
 * Ensure a filename is unique within the request. WRITER requires unique
 * upload filenames per request, and matches inputs by basename.
 */
function uniquify(filename: string, used: Set<string>): string {
  if (!used.has(filename)) {
    used.add(filename);
    return filename;
  }
  const dot = filename.lastIndexOf(".");
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  const ext = dot > 0 ? filename.slice(dot) : "";
  for (let i = 2; i < 10_000; i++) {
    const candidate = `${stem}-${i}${ext}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  // Extremely unlikely fallback.
  const fallback = `${Date.now()}-${stem}${ext}`;
  used.add(fallback);
  return fallback;
}

export function resolvePlaybookInputs(
  declared: DeclaredInput[],
  mapping: InputMapping,
  ctx: MapContext,
): ResolvedInputs {
  const inputs: PlaybookInput[] = [];
  const fileAttachments: FileAttachmentRef[] = [];
  const missingRequired: string[] = [];
  const usedFilenames = new Set<string>();

  for (const decl of declared) {
    const resolved = resolveValue(decl, mapping[decl.id], ctx);
    if (!resolved) {
      if (decl.required) missingRequired.push(decl.id);
      continue;
    }
    if (resolved.kind === "file") {
      const cleaned = sanitizeForMultipart(resolved.originalFilename);
      const filename = uniquify(cleaned, usedFilenames);
      inputs.push({ id: decl.id, value: [`file:${filename}`] });
      fileAttachments.push({
        inputId: decl.id,
        uploadId: resolved.uploadId,
        filename,
      });
    } else {
      inputs.push({ id: decl.id, value: [resolved.value] });
    }
  }
  return { inputs, fileAttachments, missingRequired };
}
