import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id: boardId } = await params;

  const runs = await prisma.playbookRun.findMany({
    where: { task: { boardId } },
    orderBy: { createdAt: "desc" },
  });

  const latestByTaskId: Record<string, (typeof runs)[number]> = {};
  for (const run of runs) {
    if (!latestByTaskId[run.taskId]) {
      latestByTaskId[run.taskId] = run;
    }
  }

  return NextResponse.json(latestByTaskId);
}
