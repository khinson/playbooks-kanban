import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const CreateTaskSchema = z.object({
  columnId: z.string(),
  title: z.string().min(1).max(280),
  description: z.string().max(20000).optional().nullable(),
  fieldValues: z.record(z.string(), z.unknown()).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id: boardId } = await params;
  const tasks = await prisma.task.findMany({
    where: { boardId },
    orderBy: [{ columnId: "asc" }, { order: "asc" }],
  });
  return NextResponse.json(tasks);
}

export async function POST(request: Request, { params }: Params) {
  const { id: boardId } = await params;
  const json = await request.json();
  const parsed = CreateTaskSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const board = await prisma.board.findUnique({ where: { id: boardId } });
  if (!board) return NextResponse.json({ error: "board_not_found" }, { status: 404 });

  const count = await prisma.task.count({ where: { boardId } });
  const code = `${board.codePrefix}-${String(count + 1).padStart(3, "0")}`;
  const last = await prisma.task.findFirst({
    where: { boardId, columnId: parsed.data.columnId },
    orderBy: { order: "desc" },
  });
  const fieldValues = parsed.data.fieldValues ?? {};
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fieldValues)) {
    if (v === "" || v == null) continue;
    cleaned[k] = v;
  }

  const task = await prisma.task.create({
    data: {
      boardId,
      columnId: parsed.data.columnId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      code,
      order: (last?.order ?? -1) + 1,
      fieldValuesJson: JSON.stringify(cleaned),
    },
  });
  return NextResponse.json(task);
}
