"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { Task } from "@prisma/client";
import { Dialog } from "./dialog";
import { FieldEditor } from "./field-editors";
import type { BoardWithRelations } from "./board-view";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: BoardWithRelations;
  defaultColumnId?: string | null;
  onCreated: (task: Task, opts: { openAfterCreate: boolean }) => void;
}

export function NewTaskDialog({
  open,
  onOpenChange,
  board,
  defaultColumnId,
  onCreated,
}: Props) {
  const leftmostColumnId = board.columns[0]?.id ?? "";
  const initialColumnId = defaultColumnId ?? leftmostColumnId;

  const [columnId, setColumnId] = useState(initialColumnId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setColumnId(defaultColumnId ?? leftmostColumnId);
      setTitle("");
      setDescription("");
      setFieldValues({});
      setError(null);
      setSubmitting(false);
    }
  }, [open, defaultColumnId, leftmostColumnId]);

  const selectedColumn = board.columns.find((c) => c.id === columnId) ?? null;

  const wipStatus = useMemo(() => {
    if (!selectedColumn || !selectedColumn.wipLimit) return null;
    const count = board.tasks.filter((t) => t.columnId === selectedColumn.id).length;
    if (count >= selectedColumn.wipLimit) {
      return {
        blocked: true as const,
        message: `${selectedColumn.name} is at its WIP limit (${count}/${selectedColumn.wipLimit}). Pick another column or raise the limit.`,
      };
    }
    if (count >= selectedColumn.wipLimit - 1) {
      return {
        blocked: false as const,
        message: `One spot left in ${selectedColumn.name} (${count}/${selectedColumn.wipLimit}).`,
      };
    }
    return null;
  }, [selectedColumn, board.tasks]);

  async function submit(e: React.FormEvent, openAfterCreate: boolean) {
    e.preventDefault();
    if (!title.trim() || !columnId || submitting) return;
    if (wipStatus?.blocked) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/boards/${board.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          columnId,
          title: title.trim(),
          description: description.trim() || null,
          fieldValues,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ? JSON.stringify(body.error) : `Failed (${res.status})`);
      }
      const task = (await res.json()) as Task;
      onCreated(task, { openAfterCreate });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="New task"
      description="Add a task to any column on this board."
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            form="new-task-form"
            onClick={(e) => submit(e, true)}
            className="btn btn-secondary"
            disabled={submitting || !title.trim() || !!wipStatus?.blocked}
            title="Create task and open it"
          >
            Create &amp; open
          </button>
          <button
            type="submit"
            form="new-task-form"
            className="btn btn-primary"
            disabled={submitting || !title.trim() || !!wipStatus?.blocked}
          >
            {submitting ? "Creating…" : "Create task"}
          </button>
        </>
      }
    >
      <form
        id="new-task-form"
        onSubmit={(e) => submit(e, false)}
        className="flex flex-col gap-4"
      >
        <div>
          <label className="label" htmlFor="new-task-title">
            Title
          </label>
          <input
            id="new-task-title"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
            placeholder="What needs doing?"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="new-task-column">
              Column
            </label>
            <select
              id="new-task-column"
              value={columnId}
              onChange={(e) => setColumnId(e.target.value)}
              className="select"
              required
            >
              {board.columns.map((c) => {
                const count = board.tasks.filter((t) => t.columnId === c.id).length;
                const wipSuffix = c.wipLimit ? ` (${count}/${c.wipLimit})` : "";
                return (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {wipSuffix}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {wipStatus && (
          <div
            className="flex items-start gap-2 text-[12.5px] rounded-[6px] px-3 py-2 border"
            style={{
              background: wipStatus.blocked
                ? "var(--color-danger-bg)"
                : "var(--color-warning-bg)",
              borderColor: wipStatus.blocked
                ? "color-mix(in srgb, var(--color-danger) 20%, transparent)"
                : "color-mix(in srgb, var(--color-warning) 25%, transparent)",
              color: wipStatus.blocked
                ? "var(--color-danger)"
                : "var(--color-warning)",
            }}
          >
            <AlertTriangle size={13} className="mt-[2px] shrink-0" />
            <span>{wipStatus.message}</span>
          </div>
        )}

        <div>
          <label className="label" htmlFor="new-task-desc">
            Description <span className="text-[var(--color-fg-subtle)]">(optional)</span>
          </label>
          <textarea
            id="new-task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="textarea"
            placeholder="Add any context a playbook or teammate will need…"
          />
        </div>

        {board.fields.length > 0 && (
          <div className="border-t border-[var(--color-border)] pt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)] mb-3">
              Fields
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {board.fields.map((f) => (
                <FieldEditor
                  key={f.id}
                  field={f}
                  value={fieldValues[f.key]}
                  onChange={(v) =>
                    setFieldValues((prev) => {
                      const next = { ...prev };
                      if (v === "" || v == null) delete next[f.key];
                      else next[f.key] = v;
                      return next;
                    })
                  }
                />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="text-[12px] text-[var(--color-danger)]">{error}</div>
        )}
      </form>
    </Dialog>
  );
}
