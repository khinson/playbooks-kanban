import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Sparkles, Hand } from "lucide-react";
import { prisma } from "@/lib/db";
import { PlaybookEditor } from "@/components/playbook-editor";

interface Params {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";

export default async function PlaybookPage({ params }: Params) {
  const { id } = await params;
  const playbook = await prisma.playbook.findUnique({
    where: { id },
    include: {
      columnAssignments: {
        include: { column: { include: { board: true } } },
      },
    },
  });
  if (!playbook) notFound();

  return (
    <div className="h-full flex flex-col">
      <header className="h-14 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center px-6 gap-3 shrink-0">
        <Link href="/playbooks" className="btn btn-ghost btn-sm">
          <ArrowLeft size={13} />
        </Link>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)]">
            Playbook
          </div>
          <div className="text-[15px] font-semibold truncate">{playbook.name}</div>
        </div>
      </header>
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1000px] mx-auto px-10 py-8">
          <PlaybookEditor playbook={playbook} />
          {playbook.columnAssignments.length > 0 && (
            <section className="mt-10">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)] mb-3">
                Wired into
              </h2>
              <div className="card overflow-hidden">
                {playbook.columnAssignments.map((a, idx) => (
                  <Link
                    key={a.id}
                    href={`/boards/${a.column.boardId}/settings`}
                    className={`flex items-center justify-between px-4 py-3 hover:bg-[var(--color-surface-hover)] ${
                      idx > 0 ? "border-t border-[var(--color-border)]" : ""
                    }`}
                  >
                    <div>
                      <div className="text-[13.5px] font-medium">{a.column.board.name}</div>
                      <div className="text-[12px] text-[var(--color-fg-muted)]">
                        {a.column.name}
                      </div>
                    </div>
                    <span className="chip chip-violet">
                      {a.autoTrigger ? <Sparkles size={10} /> : <Hand size={10} />}
                      {a.autoTrigger ? "auto" : "manual"}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
