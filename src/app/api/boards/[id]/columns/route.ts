import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const CreateColumnSchema = z.object({
  name: z.string().min(1).max(80),
  wipLimit: z.number().int().positive().nullable().optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { id: boardId } = await params;
  const json = await request.json();
  const parsed = CreateColumnSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const last = await prisma.column.findFirst({
    where: { boardId },
    orderBy: { order: "desc" },
  });
  const column = await prisma.column.create({
    data: {
      boardId,
      name: parsed.data.name,
      wipLimit: parsed.data.wipLimit ?? null,
      order: (last?.order ?? -1) + 1,
    },
  });
  return NextResponse.json(column);
}

const ReorderSchema = z.object({
  ids: z.array(z.string()),
});

export async function PATCH(request: Request, { params }: Params) {
  const { id: boardId } = await params;
  const json = await request.json();
  const parsed = ReorderSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  await prisma.$transaction(
    parsed.data.ids.map((id, idx) =>
      prisma.column.update({ where: { id }, data: { order: idx, boardId } }),
    ),
  );
  return NextResponse.json({ ok: true });
}
