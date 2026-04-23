"use client";

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Plus, Sparkles, Hand } from "lucide-react";
import type { Column, ColumnPlaybook, Playbook, Task } from "@prisma/client";
import { cn } from "@/lib/utils";

interface Props {
  column: Column & { columnPlaybook: (ColumnPlaybook & { playbook: Playbook }) | null };
  tasks: Task[];
  children: React.ReactNode;
  onCreateTask: (title: string) => void | Promise<void>;
}

export function ColumnView({ column, tasks, children, onCreateTask }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const cp = column.columnPlaybook;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask(title.trim());
    setTitle("");
    setCreating(false);
  }

  const overWip = !!(column.wipLimit && tasks.length >= column.wipLimit);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "w-[296px] shrink-0 flex flex-col rounded-[8px] bg-[var(--color-surface-sunk)] border border-[var(--color-border)] transition-colors",
        isOver && "border-[var(--color-violet)] bg-[var(--color-violet-bg)]/40",
      )}
    >
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[13px] font-semibold truncate">{column.name}</h3>
          <span className="text-[11px] font-medium text-[var(--color-fg-muted)]">
            {tasks.length}
            {column.wipLimit ? ` / ${column.wipLimit}` : ""}
          </span>
        </div>
        {cp && (
          <span
            className="chip chip-violet"
            title={`${cp.playbook.name} · ${cp.autoTrigger ? "auto" : "manual"}`}
          >
            {cp.autoTrigger ? <Sparkles size={10} /> : <Hand size={10} />}
            {cp.autoTrigger ? "auto" : "manual"}
          </span>
        )}
      </div>
      {cp && (
        <div className="px-3 pb-2 text-[11px] text-[var(--color-fg-muted)] truncate">
          {cp.playbook.name}
        </div>
      )}
      <div className="px-2 pb-2 flex flex-col gap-2 flex-1 overflow-y-auto">
        {children}
        {tasks.length === 0 && !creating && (
          <div className="text-[12px] text-[var(--color-fg-subtle)] px-2 py-6 text-center border border-dashed border-[var(--color-border)] rounded-[6px]">
            No tasks
          </div>
        )}
      </div>
      <div className="p-2 border-t border-[var(--color-border)]">
        {creating ? (
          <form onSubmit={submit} className="card p-2 flex flex-col gap-2">
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (!title.trim()) setCreating(false);
              }}
              placeholder="Task title…"
              className="input h-8 text-[13px]"
            />
            <div className="flex gap-1.5">
              <button type="submit" className="btn btn-primary btn-xs">
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setTitle("");
                }}
                className="btn btn-ghost btn-xs"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            disabled={overWip}
            className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[12px] text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface-hover)] rounded-[4px] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Plus size={12} /> {overWip ? "WIP limit reached" : "Add task"}
          </button>
        )}
      </div>
    </div>
  );
}
