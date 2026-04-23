import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const DeclaredInputSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(["text", "select", "file"]),
  required: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  description: z.string().optional(),
});

const UpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  playbookId: z.string().min(1).optional(),
  apiKey: z.string().min(1).optional(),
  declaredInputs: z.array(DeclaredInputSchema).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const playbook = await prisma.playbook.findUnique({ where: { id } });
  if (!playbook) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(playbook);
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = UpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const data: Record<string, unknown> = {};
  for (const k of ["name", "description", "playbookId", "apiKey"] as const) {
    if (parsed.data[k] !== undefined) data[k] = parsed.data[k];
  }
  if (parsed.data.declaredInputs) {
    data.declaredInputsJson = JSON.stringify(parsed.data.declaredInputs);
  }
  const playbook = await prisma.playbook.update({ where: { id }, data });
  return NextResponse.json(playbook);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.playbook.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
