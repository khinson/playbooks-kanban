import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { BoardSettings } from "@/components/board-settings";

interface Params {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";

export default async function BoardSettingsPage({ params }: Params) {
  const { id } = await params;
  const [board, playbooks] = await Promise.all([
    prisma.board.findUnique({
      where: { id },
      include: {
        columns: {
          orderBy: { order: "asc" },
          include: { columnPlaybook: { include: { playbook: true } } },
        },
        fields: { orderBy: { order: "asc" } },
      },
    }),
    prisma.playbook.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!board) notFound();

  return (
    <div className="h-full flex flex-col">
      <header className="h-14 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex items-center px-6 gap-3 shrink-0">
        <Link
          href={`/boards/${board.id}`}
          className="btn btn-ghost btn-sm"
        >
          <ArrowLeft size={13} />
        </Link>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-[var(--color-fg-muted)]">
            Settings
          </div>
          <div className="text-[15px] font-semibold truncate">{board.name}</div>
        </div>
      </header>
      <div className="flex-1 overflow-auto">
        <div className="max-w-[960px] mx-auto px-10 py-8">
          <BoardSettings board={board} playbooks={playbooks} />
        </div>
      </div>
    </div>
  );
}
