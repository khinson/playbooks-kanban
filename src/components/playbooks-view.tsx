"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { CreatePlaybookDialog } from "./create-playbook-dialog";
import { formatRelative } from "@/lib/utils";

interface PlaybookRow {
  id: string;
  name: string;
  description: string | null;
  playbookId: string;
  createdAt: Date;
  inputCount: number;
  wiredCount: number;
}

export function PlaybooksView({ playbooks }: { playbooks: PlaybookRow[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="max-w-[1200px] mx-auto px-10 py-10">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight">Playbooks</h1>
            <p className="text-[14px] text-[var(--color-fg-muted)] mt-1">
              WRITER Agent playbooks that can be wired to board columns.
            </p>
          </div>
          <button onClick={() => setOpen(true)} className="btn btn-primary">
            <Plus size={14} /> New playbook
          </button>
        </div>

        {playbooks.length === 0 ? (
          <div className="card p-12 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-lg bg-[var(--color-violet-bg)] text-[var(--color-violet-active)] flex items-center justify-center mb-4">
              <Sparkles size={22} />
            </div>
            <h3 className="text-[16px] font-semibold mb-1">Register your first playbook</h3>
            <p className="text-[13px] text-[var(--color-fg-muted)] max-w-sm mb-5">
              Paste your playbook ID and API key. Then declare its inputs so you can
              map task fields into them on a board column.
            </p>
            <button onClick={() => setOpen(true)} className="btn btn-primary">
              <Plus size={14} /> New playbook
            </button>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)] border-b border-[var(--color-border)] bg-[var(--color-surface-sunk)]">
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Playbook ID</th>
                  <th className="px-4 py-2.5 font-medium">Inputs</th>
                  <th className="px-4 py-2.5 font-medium">Wired</th>
                  <th className="px-4 py-2.5 font-medium">Added</th>
                </tr>
              </thead>
              <tbody>
                {playbooks.map((p, idx) => (
                  <tr
                    key={p.id}
                    className={`border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-surface-hover)] ${
                      idx % 2 === 1 ? "" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/playbooks/${p.id}`} className="hover:text-[var(--color-violet-active)]">
                        {p.name}
                      </Link>
                      {p.description && (
                        <div className="text-[12px] font-normal text-[var(--color-fg-muted)] truncate max-w-md">
                          {p.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-[var(--color-fg-muted)] truncate max-w-[240px]">
                      {p.playbookId}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-fg-muted)]">{p.inputCount}</td>
                    <td className="px-4 py-3">
                      {p.wiredCount > 0 ? (
                        <span className="chip chip-violet">{p.wiredCount}</span>
                      ) : (
                        <span className="text-[var(--color-fg-subtle)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-fg-muted)]">
                      {formatRelative(p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <CreatePlaybookDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
