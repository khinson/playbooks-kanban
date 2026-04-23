import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const UpdateTaskSchema = z.object({
  title: z.string().min(1).max(280).optional(),
  description: z.string().max(20000).nullable().optional(),
  fieldValues: z.record(z.string(), z.unknown()).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      runs: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          files: { orderBy: { filename: "asc" } },
          columnPlaybook: { include: { playbook: true } },
        },
      },
      column: { include: { columnPlaybook: { include: { playbook: true } } } },
    },
  });
  if (!task) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(task);
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = UpdateTaskSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const data: { title?: string; description?: string | null; fieldValuesJson?: string } = {};
  if (parsed.data.title !== undefined) data.title = parsed.data.title;
  if (parsed.data.description !== undefined) data.description = parsed.data.description;
  if (parsed.data.fieldValues !== undefined) {
    data.fieldValuesJson = JSON.stringify(parsed.data.fieldValues);
  }
  const task = await prisma.task.update({ where: { id }, data });
  return NextResponse.json(task);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.task.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
