import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const UpdateBoardSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).optional().nullable(),
  codePrefix: z.string().min(1).max(6).regex(/^[A-Z0-9]+$/).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const board = await prisma.board.findUnique({
    where: { id },
    include: {
      columns: {
        orderBy: { order: "asc" },
        include: { columnPlaybook: { include: { playbook: true } } },
      },
      fields: { orderBy: { order: "asc" } },
    },
  });
  if (!board) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(board);
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = UpdateBoardSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const board = await prisma.board.update({ where: { id }, data: parsed.data });
  return NextResponse.json(board);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.board.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
