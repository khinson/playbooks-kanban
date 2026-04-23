import { prisma } from "@/lib/db";
import { HomeView } from "@/components/home-view";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [boards, playbookCount] = await Promise.all([
    prisma.board.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { tasks: true, columns: true } },
        columns: {
          select: {
            id: true,
            columnPlaybook: { select: { id: true, autoTrigger: true } },
          },
        },
      },
    }),
    prisma.playbook.count(),
  ]);

  const boardsWithAutomations = boards.map((b) => ({
    id: b.id,
    name: b.name,
    description: b.description,
    codePrefix: b.codePrefix,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    taskCount: b._count.tasks,
    columnCount: b._count.columns,
    automationCount: b.columns.filter((c) => c.columnPlaybook).length,
  }));

  return <HomeView boards={boardsWithAutomations} playbookCount={playbookCount} />;
}
