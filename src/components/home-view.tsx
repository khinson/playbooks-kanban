"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Sparkles, KanbanSquare, ArrowRight } from "lucide-react";
import { CreateBoardDialog } from "./create-board-dialog";
import { formatRelative } from "@/lib/utils";

interface BoardSummary {
  id: string;
  name: string;
  description: string | null;
  codePrefix: string;
  createdAt: Date;
  updatedAt: Date;
  taskCount: number;
  columnCount: number;
  automationCount: number;
}

export function HomeView({
  boards,
  playbookCount,
}: {
  boards: BoardSummary[];
  playbookCount: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="max-w-[1200px] mx-auto px-10 py-10">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight">Overview</h1>
            <p className="text-[14px] text-[var(--color-fg-muted)] mt-1">
              Your kanban boards and playbook automations in one place.
            </p>
          </div>
          <button onClick={() => setOpen(true)} className="btn btn-primary">
            <Plus size={14} /> New board
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-10">
          <Stat
            icon={<KanbanSquare size={14} />}
            label="Boards"
            value={boards.length}
          />
          <Stat
            icon={<Sparkles size={14} />}
            label="Playbooks"
            value={playbookCount}
            href="/playbooks"
          />
          <Stat
            label="Automations wired"
            value={boards.reduce((sum, b) => sum + b.automationCount, 0)}
          />
        </div>

        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-semibold">Boards</h2>
          <span className="text-[12px] text-[var(--color-fg-muted)]">
            {boards.length} total
          </span>
        </div>

        {boards.length === 0 ? (
          <EmptyState onCreate={() => setOpen(true)} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {boards.map((board) => (
              <BoardCard key={board.id} board={board} />
            ))}
            <button
              onClick={() => setOpen(true)}
              className="card flex flex-col items-center justify-center gap-2 py-10 border-dashed text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)] transition"
              style={{ borderStyle: "dashed" }}
            >
              <Plus size={18} />
              <span className="text-[13px] font-medium">New board</span>
            </button>
          </div>
        )}
      </div>
      <CreateBoardDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

function Stat({
  icon,
  label,
  value,
  href,
}: {
  icon?: React.ReactNode;
  label: string;
  value: number;
  href?: string;
}) {
  const content = (
    <div className="card px-4 py-3.5 flex items-center gap-3 h-full hover:border-[var(--color-border-strong)] transition">
      {icon && (
        <div className="w-8 h-8 rounded-md bg-[var(--color-violet-bg)] text-[var(--color-violet-active)] flex items-center justify-center">
          {icon}
        </div>
      )}
      <div className="flex-1">
        <div className="text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)]">
          {label}
        </div>
        <div className="text-[20px] font-semibold leading-tight">{value}</div>
      </div>
      {href && <ArrowRight size={14} className="text-[var(--color-fg-subtle)]" />}
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

function BoardCard({ board }: { board: BoardSummary }) {
  return (
    <Link
      href={`/boards/${board.id}`}
      className="card p-4 group hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-sm)] transition flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[11px] font-mono text-[var(--color-fg-subtle)]">
            {board.codePrefix}
          </span>
          <h3 className="text-[15px] font-semibold leading-snug truncate">
            {board.name}
          </h3>
        </div>
        {board.automationCount > 0 && (
          <span className="chip chip-violet">
            <Sparkles size={10} /> {board.automationCount}
          </span>
        )}
      </div>
      {board.description ? (
        <p className="text-[13px] text-[var(--color-fg-muted)] line-clamp-2 min-h-[36px]">
          {board.description}
        </p>
      ) : (
        <p className="text-[13px] text-[var(--color-fg-subtle)] italic min-h-[36px]">
          No description
        </p>
      )}
      <div className="flex items-center justify-between text-[12px] text-[var(--color-fg-muted)] pt-2 border-t border-[var(--color-border)]">
        <span>
          {board.columnCount} col · {board.taskCount} task
          {board.taskCount === 1 ? "" : "s"}
        </span>
        <span>{formatRelative(board.updatedAt)}</span>
      </div>
    </Link>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="card p-12 flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-lg bg-[var(--color-violet-bg)] text-[var(--color-violet-active)] flex items-center justify-center mb-4">
        <KanbanSquare size={22} />
      </div>
      <h3 className="text-[16px] font-semibold mb-1">Create your first board</h3>
      <p className="text-[13px] text-[var(--color-fg-muted)] max-w-sm mb-5">
        A board comes with default columns and fields, and can be wired to WRITER Agent
        playbooks to automate work as tasks move.
      </p>
      <button onClick={onCreate} className="btn btn-primary">
        <Plus size={14} /> New board
      </button>
    </div>
  );
}
