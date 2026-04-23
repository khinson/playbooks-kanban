import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const UpdateFieldSchema = z.object({
  label: z.string().min(1).max(80).optional(),
  required: z.boolean().optional(),
  choices: z.array(z.string()).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const json = await request.json();
  const parsed = UpdateFieldSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const existing = await prisma.fieldDefinition.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const optionsJson =
    parsed.data.choices && (existing.type === "select" || existing.type === "multiselect")
      ? JSON.stringify({ choices: parsed.data.choices })
      : existing.optionsJson;
  const field = await prisma.fieldDefinition.update({
    where: { id },
    data: {
      label: parsed.data.label ?? existing.label,
      required: parsed.data.required ?? existing.required,
      optionsJson,
    },
  });
  return NextResponse.json(field);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  await prisma.fieldDefinition.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
