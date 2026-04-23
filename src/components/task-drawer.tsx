"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Trash2,
  Play,
  RefreshCcw,
  Download,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Paperclip,
  Eye,
} from "lucide-react";
import type {
  ColumnPlaybook,
  Playbook,
  PlaybookRun,
  RunFile,
  Task,
} from "@prisma/client";
import type { BoardWithRelations } from "./board-view";
import { safeParse, formatRelative, cn } from "@/lib/utils";
import {
  TERMINAL_STATUSES,
  isFileFieldValue,
  type RunStatus,
} from "@/lib/types";
import { FileFieldEditor, formatBytes } from "./field-editors";
import { RUN_FILE_DRAG_MIME, type RunFileDragPayload } from "@/lib/dnd";
import { isPreviewable } from "@/lib/preview";
import { FilePreviewDialog } from "./file-preview-dialog";

type RunWithDetails = PlaybookRun & {
  files: RunFile[];
  columnPlaybook: (ColumnPlaybook & { playbook: Playbook }) | null;
};

interface TaskWithRuns extends Task {
  runs: RunWithDetails[];
}

interface Props {
  taskId: string;
  board: BoardWithRelations;
  onClose: () => void;
  onTaskUpdate: (task: Task) => void;
}

export function TaskDrawer({ taskId, board, onClose, onTaskUpdate }: Props) {
  const [task, setTask] = useState<TaskWithRuns | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);

  const column = board.columns.find((c) => c.id === task?.columnId);
  const cp = column?.columnPlaybook ?? null;

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (res.ok) {
        const data = await res.json();
        setTask(data);
        setLoadError(null);
      } else {
        const body = await res.json().catch(() => ({}));
        setLoadError(
          typeof body.error === "string"
            ? body.error
            : `Failed to load task (${res.status})`,
        );
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load task");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const hasActiveRun = useMemo(() => {
    if (!task) return false;
    return task.runs.some((r) => !TERMINAL_STATUSES.has(r.status as RunStatus));
  }, [task]);

  useEffect(() => {
    if (!hasActiveRun) return;
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [hasActiveRun, refresh]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function patchTask(body: Record<string, unknown>) {
    if (!task) return;
    setSaving(true);
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const updated = await res.json();
      setTask({ ...task, ...updated });
      onTaskUpdate(updated);
    }
    setSaving(false);
  }

  async function saveField(key: string, value: unknown) {
    if (!task) return;
    const values = safeParse<Record<string, unknown>>(task.fieldValuesJson, {});
    if (value === "" || value == null) delete values[key];
    else values[key] = value;
    await patchTask({ fieldValues: values });
  }

  async function deleteTask() {
    if (!confirm("Delete this task?")) return;
    await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    onClose();
  }

  async function triggerManual() {
    setTriggering(true);
    await fetch(`/api/tasks/${taskId}/runs`, { method: "POST" });
    setTriggering(false);
    refresh();
  }

  return (
    <AnimatePresence>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
      />
      <motion.aside
        key="drawer"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="fixed top-0 right-0 z-50 h-full w-full max-w-[640px] bg-[var(--color-surface)] border-l border-[var(--color-border)] shadow-[var(--shadow-lg)] flex flex-col"
      >
        {loading ? (
          <div className="p-10 text-[13px] text-[var(--color-fg-muted)]">Loading…</div>
        ) : loadError || !task ? (
          <div className="p-10 flex flex-col gap-3 items-start">
            <div className="text-[13px] text-[var(--color-danger)] font-mono whitespace-pre-wrap">
              {loadError ?? "Task not found"}
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError(null);
                refresh();
              }}
              className="btn btn-secondary btn-xs"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-xs"
            >
              Close
            </button>
          </div>
        ) : (
          <>
            <header className="h-14 border-b border-[var(--color-border)] px-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-mono text-[var(--color-fg-subtle)]">
                  {task.code}
                </span>
                <span className="text-[var(--color-fg-subtle)]">·</span>
                <span className="text-[13px] text-[var(--color-fg-muted)] truncate">
                  {column?.name}
                </span>
                {saving && (
                  <span className="text-[11px] text-[var(--color-violet-active)]">saving…</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button onClick={deleteTask} className="btn btn-ghost btn-sm" title="Delete">
                  <Trash2 size={13} />
                </button>
                <button onClick={onClose} className="btn btn-ghost btn-sm" title="Close">
                  <X size={14} />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto">
              <div className="px-5 py-5">
                <EditableTitle
                  initial={task.title}
                  onSave={(v) => patchTask({ title: v })}
                />
                <div className="mt-4">
                  <label className="label">Description</label>
                  <EditableDescription
                    initial={task.description ?? ""}
                    onSave={(v) => patchTask({ description: v })}
                  />
                </div>
              </div>

              {board.fields.length > 0 && (
                <div className="px-5 pb-5 border-t border-[var(--color-border)] pt-5">
                  <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)] mb-3">
                    Fields
                  </h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                    {board.fields.map((f) => {
                      const values = safeParse<Record<string, unknown>>(
                        task.fieldValuesJson,
                        {},
                      );
                      return (
                        <FieldEditor
                          key={f.id}
                          field={f}
                          value={values[f.key]}
                          onChange={(v) => saveField(f.key, v)}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {(cp || task.runs.length > 0) && (
                <div className="px-5 pb-6 border-t border-[var(--color-border)] pt-5">
                  <div className="flex items-center justify-between mb-3 gap-4">
                    <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)]">
                      Playbook
                    </h3>
                    <button
                      onClick={refresh}
                      className="btn btn-ghost btn-sm"
                      title="Refresh"
                    >
                      <RefreshCcw size={12} />
                    </button>
                  </div>
                  {cp && (
                    <div className="card p-3 flex items-center justify-between gap-3 mb-4 border-[var(--color-violet-border)] bg-[var(--color-violet-bg)]/40">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-md bg-[var(--color-violet-bg)] text-[var(--color-violet-active)] flex items-center justify-center shrink-0">
                          <Sparkles size={13} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-medium truncate">
                            {cp.playbook.name}
                          </div>
                          <div className="text-[11px] text-[var(--color-fg-muted)]">
                            Current column ·{" "}
                            {cp.autoTrigger
                              ? "auto-runs on entry"
                              : "manual trigger only"}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={triggerManual}
                        disabled={triggering}
                        className="btn btn-violet btn-sm shrink-0"
                      >
                        <Play size={11} /> {triggering ? "Starting…" : "Run"}
                      </button>
                    </div>
                  )}
                  <GroupedRunsPanel
                    runs={task.runs}
                    currentPlaybookId={cp?.playbookId ?? null}
                    hasCurrentPlaybook={!!cp}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </motion.aside>
    </AnimatePresence>
  );
}

function EditableTitle({
  initial,
  onSave,
}: {
  initial: string;
  onSave: (v: string) => void;
}) {
  const [v, setV] = useState(initial);
  useEffect(() => setV(initial), [initial]);
  return (
    <textarea
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== initial && onSave(v)}
      rows={Math.max(1, Math.ceil(v.length / 52))}
      className="w-full text-[20px] font-semibold leading-tight resize-none bg-transparent focus:outline-none placeholder:text-[var(--color-fg-subtle)]"
      placeholder="Untitled task"
    />
  );
}

function EditableDescription({
  initial,
  onSave,
}: {
  initial: string;
  onSave: (v: string) => void;
}) {
  const [v, setV] = useState(initial);
  useEffect(() => setV(initial), [initial]);
  return (
    <textarea
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== initial && onSave(v)}
      rows={4}
      placeholder="Add a description…"
      className="textarea text-[13.5px]"
    />
  );
}

function FieldEditor({
  field,
  value,
  onChange,
}: {
  field: {
    key: string;
    label: string;
    type: string;
    optionsJson: string | null;
  };
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const opts = safeParse<{ choices?: string[] }>(field.optionsJson, {});
  const v = (value ?? "") as string;

  if (field.type === "file") {
    return (
      <div className="block col-span-2">
        <span className="label">{field.label}</span>
        <FileFieldEditor
          value={isFileFieldValue(value) ? value : null}
          onChange={(v) => onChange(v)}
        />
      </div>
    );
  }

  return (
    <label className="block">
      <span className="label">{field.label}</span>
      {field.type === "longtext" ? (
        <textarea
          defaultValue={v}
          onBlur={(e) => onChange(e.target.value)}
          rows={3}
          className="textarea text-[13px]"
        />
      ) : field.type === "select" ? (
        <select
          value={v}
          onChange={(e) => onChange(e.target.value)}
          className="select"
        >
          <option value="">—</option>
          {(opts.choices ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      ) : field.type === "date" ? (
        <input
          type="date"
          defaultValue={v}
          onBlur={(e) => onChange(e.target.value)}
          className="input"
        />
      ) : field.type === "number" ? (
        <input
          type="number"
          defaultValue={v}
          onBlur={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          className="input"
        />
      ) : field.type === "url" ? (
        <input
          type="url"
          defaultValue={v}
          onBlur={(e) => onChange(e.target.value)}
          className="input"
          placeholder="https://"
        />
      ) : (
        <input
          type="text"
          defaultValue={v}
          onBlur={(e) => onChange(e.target.value)}
          className="input"
        />
      )}
    </label>
  );
}

interface RunGroupData {
  playbookId: string;
  playbookName: string;
  runs: RunWithDetails[];
}

function GroupedRunsPanel({
  runs,
  currentPlaybookId,
  hasCurrentPlaybook,
}: {
  runs: RunWithDetails[];
  currentPlaybookId: string | null;
  hasCurrentPlaybook: boolean;
}) {
  const groups = useMemo<RunGroupData[]>(() => {
    const byId = new Map<string, RunGroupData>();
    for (const r of runs) {
      const pid = r.columnPlaybook?.playbook.id ?? "__unknown";
      const name = r.columnPlaybook?.playbook.name ?? "Unknown playbook";
      const existing = byId.get(pid);
      if (existing) {
        existing.runs.push(r);
      } else {
        byId.set(pid, { playbookId: pid, playbookName: name, runs: [r] });
      }
    }
    const list = Array.from(byId.values());
    list.sort((a, b) => {
      if (a.playbookId === currentPlaybookId) return -1;
      if (b.playbookId === currentPlaybookId) return 1;
      const ta = new Date(
        a.runs[0]?.startedAt ?? a.runs[0]?.createdAt ?? 0,
      ).getTime();
      const tb = new Date(
        b.runs[0]?.startedAt ?? b.runs[0]?.createdAt ?? 0,
      ).getTime();
      return tb - ta;
    });
    return list;
  }, [runs, currentPlaybookId]);

  if (groups.length === 0) {
    return (
      <p className="text-[12.5px] text-[var(--color-fg-muted)] px-3 py-5 text-center border border-dashed border-[var(--color-border)] rounded-[6px]">
        {hasCurrentPlaybook
          ? "No runs yet. Move a task here or click Run."
          : "No runs for this task yet."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <RunGroup
          key={g.playbookId}
          group={g}
          isCurrent={g.playbookId === currentPlaybookId}
        />
      ))}
    </div>
  );
}

function RunGroup({
  group,
  isCurrent,
}: {
  group: RunGroupData;
  isCurrent: boolean;
}) {
  const runCount = group.runs.length;
  return (
    <div>
      <div className="flex items-center gap-2 mb-2 px-0.5">
        <Sparkles
          size={11}
          className="text-[var(--color-violet-active)] shrink-0"
        />
        <span className="text-[12.5px] font-semibold truncate">
          {group.playbookName}
        </span>
        {isCurrent && (
          <span className="chip chip-violet text-[10px] leading-none">
            Current column
          </span>
        )}
        <span className="text-[11px] text-[var(--color-fg-subtle)] ml-auto shrink-0">
          {runCount} run{runCount === 1 ? "" : "s"}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {group.runs.map((run) => (
          <RunRow key={run.id} run={run} />
        ))}
      </div>
    </div>
  );
}

function RunRow({ run }: { run: RunWithDetails }) {
  const [open, setOpen] = useState(
    !TERMINAL_STATUSES.has(run.status as RunStatus) || run.status === "completed",
  );
  const isActive = !TERMINAL_STATUSES.has(run.status as RunStatus);
  const outputs = safeParse<unknown>(run.outputsJson, null);
  const files = run.files ?? [];

  const statusChip: Record<string, string> = {
    pending: "chip",
    running: "chip-violet",
    completed: "chip-success",
    failed: "chip-danger",
    error: "chip-danger",
    stopped: "chip",
    awaiting_user_response: "chip-warning",
  };

  return (
    <div
      className={cn(
        "card overflow-hidden",
        isActive && "border-[var(--color-violet-border)]",
      )}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-[var(--color-surface-hover)]"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown size={12} className="text-[var(--color-fg-subtle)]" />
          ) : (
            <ChevronRight size={12} className="text-[var(--color-fg-subtle)]" />
          )}
          <span
            className={cn(
              "chip",
              statusChip[run.status] ?? "chip",
              isActive && "pulse-violet",
            )}
          >
            {run.status}
          </span>
          <span className="text-[12px] text-[var(--color-fg-muted)] truncate">
            {run.triggerKind} · {formatRelative(run.startedAt ?? run.createdAt)}
          </span>
        </div>
        {run.threadId && (
          <span
            className="text-[11px] font-mono text-[var(--color-fg-subtle)] truncate"
            title={run.threadId}
          >
            {run.threadId.slice(0, 8)}
          </span>
        )}
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 border-t border-[var(--color-border)] bg-[var(--color-surface-sunk)]/40">
          {run.error && (
            <div className="text-[12px] text-[var(--color-danger)] font-mono mb-2 whitespace-pre-wrap">
              {run.error}
            </div>
          )}
          {files.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)]">
                  Deliverables · {files.length}
                </div>
                <a
                  href={`/api/runs/${run.id}/deliverables`}
                  className="btn btn-ghost btn-xs"
                  title="Download all as .zip"
                >
                  <Download size={11} /> All as .zip
                </a>
              </div>
              <ul className="flex flex-col gap-1">
                {files.map((f) => (
                  <DeliverableFileRow key={f.id} runId={run.id} file={f} />
                ))}
              </ul>
              <p className="text-[11px] text-[var(--color-fg-subtle)] mt-1.5">
                Drag a file onto any file field to attach it.
              </p>
            </div>
          )}
          {!files.length && run.deliverablesPath && (
            <a
              href={`/api/runs/${run.id}/deliverables`}
              className="btn btn-secondary btn-xs"
            >
              <Download size={11} /> Download deliverables
            </a>
          )}
          {outputs !== null && outputs !== undefined && (
            <div className="mt-2">
              <div className="text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)] mb-1.5">
                Output
              </div>
              <pre className="text-[12px] font-mono bg-[var(--color-surface)] border border-[var(--color-border)] p-2.5 rounded-[4px] overflow-x-auto whitespace-pre-wrap">
                {typeof outputs === "string"
                  ? outputs
                  : JSON.stringify(outputs, null, 2)}
              </pre>
            </div>
          )}
          {!run.error &&
            !files.length &&
            !run.deliverablesPath &&
            outputs === null &&
            !isActive && (
              <p className="text-[12px] text-[var(--color-fg-muted)]">
                Finished with no deliverables.
              </p>
            )}
        </div>
      )}
    </div>
  );
}

function DeliverableFileRow({
  runId,
  file,
}: {
  runId: string;
  file: RunFile;
}) {
  const [dragging, setDragging] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const inlineHref = `/api/runs/${runId}/files/${file.id}`;
  const downloadHref = `${inlineHref}?download=1`;
  const canPreview = isPreviewable(file.mimetype, file.filename);

  function onDragStart(e: React.DragEvent<HTMLLIElement>) {
    const payload: RunFileDragPayload = {
      runFileId: file.id,
      runId,
      filename: file.filename,
      mimetype: file.mimetype,
      size: file.size,
    };
    e.dataTransfer.setData(RUN_FILE_DRAG_MIME, JSON.stringify(payload));
    e.dataTransfer.setData("text/plain", file.filename);
    e.dataTransfer.effectAllowed = "copy";
    setDragging(true);
  }

  return (
    <>
      <li
        draggable
        onDragStart={onDragStart}
        onDragEnd={() => setDragging(false)}
        className={cn(
          "group flex items-center gap-2 px-2 py-1.5 rounded-[5px] border border-transparent hover:border-[var(--color-border)] hover:bg-[var(--color-surface)] cursor-grab active:cursor-grabbing select-none",
          dragging && "opacity-50",
        )}
        title="Drag onto a file field to attach, or click to preview/download"
      >
        <Paperclip
          size={12}
          className="text-[var(--color-fg-subtle)] shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="text-[12.5px] font-medium truncate" title={file.filename}>
            {file.filename}
          </div>
          <div className="text-[11px] text-[var(--color-fg-subtle)] truncate">
            {file.mimetype || "file"} · {formatBytes(file.size)}
          </div>
        </div>
        {canPreview && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewOpen(true);
            }}
            className="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 transition-opacity"
            title="Preview"
          >
            <Eye size={11} />
          </button>
        )}
        <a
          href={downloadHref}
          download={file.filename}
          onClick={(e) => e.stopPropagation()}
          className="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 transition-opacity"
          title="Download"
        >
          <Download size={11} />
        </a>
      </li>
      {canPreview && (
        <FilePreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          filename={file.filename}
          mimetype={file.mimetype}
          src={inlineHref}
          downloadHref={downloadHref}
        />
      )}
    </>
  );
}
