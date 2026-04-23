import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const UpdateColumnSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  wipLimit: z.number().int().positive().nullable().optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = UpdateColumnSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const column = await prisma.column.update({ where: { id }, data: parsed.data });
  return NextResponse.json(column);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.column.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
