import { prisma } from "@/lib/db";
import { PlaybooksView } from "@/components/playbooks-view";
import { safeParse } from "@/lib/utils";
import type { DeclaredInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PlaybooksPage() {
  const rows = await prisma.playbook.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { columnAssignments: true } } },
  });

  const playbooks = rows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    playbookId: p.playbookId,
    createdAt: p.createdAt,
    inputCount: safeParse<DeclaredInput[]>(p.declaredInputsJson, []).length,
    wiredCount: p._count.columnAssignments,
  }));

  return <PlaybooksView playbooks={playbooks} />;
}
