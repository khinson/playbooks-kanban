"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Sparkles, Plus, KanbanSquare } from "lucide-react";
import { useState } from "react";
import { CreateBoardDialog } from "./create-board-dialog";
import { cn } from "@/lib/utils";

interface Props {
  boards: { id: string; name: string }[];
  playbooks: { id: string; name: string }[];
}

export function Sidebar({ boards, playbooks }: Props) {
  const pathname = usePathname();
  const [creatingBoard, setCreatingBoard] = useState(false);

  function isActive(href: string, exact = false) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <>
      <aside className="w-[248px] shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col">
        <div className="h-14 flex items-center px-4 border-b border-[var(--color-border)]">
          <Link href="/" className="flex items-center gap-2 font-semibold text-[15px]">
            <span
              className="w-6 h-6 rounded-md bg-[var(--color-violet)] flex items-center justify-center"
              aria-hidden
            >
              <KanbanSquare size={14} className="text-white" />
            </span>
            <span>Playbooks Kanban</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          <div className="px-3">
            <Link href="/" className={cn("nav-link", isActive("/", true) && "active")}>
              <LayoutGrid size={14} />
              <span>Overview</span>
            </Link>
          </div>

          <div className="mt-6 px-3">
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-fg-subtle)]">
                Boards
              </span>
              <button
                onClick={() => setCreatingBoard(true)}
                className="h-5 w-5 rounded flex items-center justify-center text-[var(--color-fg-subtle)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-fg)]"
                title="New board"
              >
                <Plus size={12} />
              </button>
            </div>
            {boards.length === 0 ? (
              <button
                onClick={() => setCreatingBoard(true)}
                className="nav-link text-[var(--color-fg-subtle)] italic"
              >
                No boards yet
              </button>
            ) : (
              <ul className="flex flex-col gap-[1px]">
                {boards.map((board) => (
                  <li key={board.id}>
                    <Link
                      href={`/boards/${board.id}`}
                      className={cn(
                        "nav-link truncate",
                        isActive(`/boards/${board.id}`) && "active",
                      )}
                    >
                      <span className="truncate">{board.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-6 px-3">
            <div className="flex items-center justify-between px-2 mb-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-fg-subtle)]">
                Playbooks
              </span>
            </div>
            <Link
              href="/playbooks"
              className={cn("nav-link", isActive("/playbooks", true) && "active")}
            >
              <Sparkles size={14} />
              <span>All playbooks</span>
              <span className="ml-auto text-[11px] text-[var(--color-fg-subtle)]">
                {playbooks.length}
              </span>
            </Link>
            {playbooks.slice(0, 6).map((p) => (
              <Link
                key={p.id}
                href={`/playbooks/${p.id}`}
                className={cn(
                  "nav-link truncate pl-[26px]",
                  isActive(`/playbooks/${p.id}`) && "active",
                )}
              >
                <span className="truncate">{p.name}</span>
              </Link>
            ))}
          </div>
        </nav>

        <div className="border-t border-[var(--color-border)] p-3 text-[11px] text-[var(--color-fg-subtle)] flex items-center justify-between">
          <span>Single-user</span>
          <span className="font-mono">:8000</span>
        </div>
      </aside>
      <CreateBoardDialog
        open={creatingBoard}
        onOpenChange={setCreatingBoard}
      />
    </>
  );
}
