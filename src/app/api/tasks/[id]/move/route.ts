import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { startRunForTask } from "@/lib/run-worker";

const MoveTaskSchema = z.object({
  columnId: z.string(),
  order: z.number().int().min(0),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = MoveTaskSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }

  const { columnId, order } = parsed.data;
  const existing = await prisma.task.findUnique({
    where: { id },
    include: { column: { include: { columnPlaybook: true } } },
  });
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const movedToNewColumn = existing.columnId !== columnId;

  await prisma.$transaction(async (tx) => {
    if (movedToNewColumn) {
      await tx.task.updateMany({
        where: { columnId: existing.columnId, order: { gt: existing.order } },
        data: { order: { decrement: 1 } },
      });
      await tx.task.updateMany({
        where: { columnId, order: { gte: order } },
        data: { order: { increment: 1 } },
      });
    } else if (order > existing.order) {
      await tx.task.updateMany({
        where: {
          columnId,
          order: { gt: existing.order, lte: order },
        },
        data: { order: { decrement: 1 } },
      });
    } else if (order < existing.order) {
      await tx.task.updateMany({
        where: {
          columnId,
          order: { gte: order, lt: existing.order },
        },
        data: { order: { increment: 1 } },
      });
    }
    await tx.task.update({ where: { id }, data: { columnId, order } });
  });

  let runId: string | null = null;
  if (movedToNewColumn) {
    const destination = await prisma.column.findUnique({
      where: { id: columnId },
      include: { columnPlaybook: true },
    });
    if (destination?.columnPlaybook?.autoTrigger) {
      try {
        const r = await startRunForTask({ taskId: id, triggerKind: "auto" });
        runId = r.runId;
      } catch (err) {
        console.error("auto-trigger failed", err);
      }
    }
  }

  return NextResponse.json({ ok: true, runId });
}
