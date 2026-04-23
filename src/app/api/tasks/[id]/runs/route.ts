import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { startRunForTask } from "@/lib/run-worker";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const runs = await prisma.playbookRun.findMany({
    where: { taskId: id },
    orderBy: { createdAt: "desc" },
    take: 25,
  });
  return NextResponse.json(runs);
}

export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  try {
    const result = await startRunForTask({ taskId: id, triggerKind: "manual" });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "failed" },
      { status: 400 },
    );
  }
}
