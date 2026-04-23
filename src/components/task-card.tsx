"use client";

import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";
import type {
  Column,
  ColumnPlaybook,
  FieldDefinition,
  Playbook,
  PlaybookRun,
  Task,
} from "@prisma/client";
import { Sparkles, Hand, Paperclip } from "lucide-react";
import { safeParse, cn, formatRelative } from "@/lib/utils";
import { isFileFieldValue, TERMINAL_STATUSES, type RunStatus } from "@/lib/types";

interface Props {
  task: Task;
  column: Column & { columnPlaybook?: (ColumnPlaybook & { playbook: Playbook }) | null };
  fields: FieldDefinition[];
  latestRun?: PlaybookRun | null;
  onOpen: () => void;
  isOverlay?: boolean;
}

const PRIORITY_CHIP: Record<string, string> = {
  P0: "chip-danger",
  P1: "chip-warning",
  P2: "chip",
  P3: "chip",
};

export function TaskCard({
  task,
  column,
  fields,
  latestRun,
  onOpen,
  isOverlay,
}: Props) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } =
    useSortable({ id: task.id, disabled: isOverlay });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging && !isOverlay ? 0.3 : 1,
  };

  const values = safeParse<Record<string, unknown>>(task.fieldValuesJson, {});
  const priority = typeof values.priority === "string" ? values.priority : null;
  const owner = typeof values.owner === "string" ? values.owner : null;
  const extraFields = fields
    .filter((f) => f.key !== "priority" && f.key !== "owner")
    .map((f) => ({ field: f, value: values[f.key] }))
    .filter(({ value }) => value !== undefined && value !== "" && value !== null)
    .slice(0, 2);

  const cp = column.columnPlaybook;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        if (isDragging) return;
        e.stopPropagation();
        onOpen();
      }}
      className={cn(
        "card p-3 cursor-grab active:cursor-grabbing select-none hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-sm)] transition",
        isOverlay && "shadow-[var(--shadow-lg)] rotate-[-1deg]",
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-mono text-[var(--color-fg-subtle)]">
          {task.code}
        </span>
        <div className="flex items-center gap-1">
          {priority && (
            <span className={cn("chip", PRIORITY_CHIP[priority] ?? "chip")}>{priority}</span>
          )}
          {latestRun ? (
            <RunStatusChip run={latestRun} playbookName={cp?.playbook.name ?? null} />
          ) : cp ? (
            <span
              className="chip chip-violet"
              title={`${cp.playbook.name} · ${cp.autoTrigger ? "auto" : "manual"}`}
            >
              {cp.autoTrigger ? <Sparkles size={9} /> : <Hand size={9} />}
            </span>
          ) : null}
        </div>
      </div>
      <h4 className="text-[13.5px] font-medium leading-snug text-[var(--color-fg)]">
        {task.title}
      </h4>
      {(owner || extraFields.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 pt-2 border-t border-[var(--color-border)] text-[11px] text-[var(--color-fg-muted)]">
          {owner && (
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-[var(--color-surface-sunk)] text-[9px] font-medium text-[var(--color-fg)] flex items-center justify-center uppercase">
                {owner.slice(0, 1)}
              </span>
              <span>{owner}</span>
            </span>
          )}
          {extraFields.map(({ field, value }) => (
            <span key={field.id} className="inline-flex items-center gap-1">
              {isFileFieldValue(value) ? (
                <>
                  <Paperclip size={10} className="text-[var(--color-fg-subtle)]" />
                  <span className="truncate max-w-[120px]">{value.filename}</span>
                </>
              ) : (
                <>
                  <span className="text-[var(--color-fg-subtle)]">{field.label}: </span>
                  {String(value)}
                </>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const RUN_LABEL: Record<string, string> = {
  pending: "Queued",
  running: "Running",
  awaiting_user_response: "Needs input",
  completed: "Done",
  failed: "Failed",
  error: "Failed",
  stopped: "Stopped",
};

const RUN_CHIP: Record<string, string> = {
  pending: "chip chip-violet",
  running: "chip chip-violet",
  awaiting_user_response: "chip chip-warning",
  completed: "chip chip-success",
  failed: "chip chip-danger",
  error: "chip chip-danger",
  stopped: "chip",
};

function RunStatusChip({
  run,
  playbookName,
}: {
  run: PlaybookRun;
  playbookName: string | null;
}) {
  const isActive = !TERMINAL_STATUSES.has(run.status as RunStatus);
  const label = RUN_LABEL[run.status] ?? run.status;
  const chipClasses = RUN_CHIP[run.status] ?? "chip";
  const timestamp = run.completedAt ?? run.startedAt ?? run.createdAt;
  const when = timestamp ? formatRelative(timestamp) : null;
  const tooltipParts = [
    playbookName,
    label,
    when ? (isActive ? `started ${when}` : when) : null,
  ].filter(Boolean);
  const title = tooltipParts.join(" · ");

  return (
    <span
      className={cn(chipClasses, isActive && "pulse-violet")}
      title={title || label}
    >
      {!isActive && run.status === "completed" && <Sparkles size={9} />}
      {label}
    </span>
  );
}
