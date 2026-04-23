import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { BoardView } from "@/components/board-view";

interface Params {
  params: Promise<{ id: string }>;
}

export const dynamic = "force-dynamic";

export default async function BoardPage({ params }: Params) {
  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    include: {
      columns: {
        orderBy: { order: "asc" },
        include: { columnPlaybook: { include: { playbook: true } } },
      },
      fields: { orderBy: { order: "asc" } },
      tasks: {
        orderBy: { order: "asc" },
        include: {
          runs: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });
  if (!board) notFound();

  return <BoardView board={board} />;
}
