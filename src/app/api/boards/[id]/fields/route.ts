import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { slugifyKey } from "@/lib/utils";

const CreateFieldSchema = z.object({
  label: z.string().min(1).max(80),
  type: z.enum(["text", "longtext", "number", "select", "multiselect", "date", "url", "file"]),
  required: z.boolean().optional(),
  choices: z.array(z.string()).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { id: boardId } = await params;
  const json = await request.json();
  const parsed = CreateFieldSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const last = await prisma.fieldDefinition.findFirst({
    where: { boardId },
    orderBy: { order: "desc" },
  });
  const baseKey = slugifyKey(parsed.data.label);
  let key = baseKey;
  let suffix = 1;
  while (await prisma.fieldDefinition.findUnique({ where: { boardId_key: { boardId, key } } })) {
    suffix += 1;
    key = `${baseKey}_${suffix}`;
  }
  const optionsJson =
    parsed.data.type === "select" || parsed.data.type === "multiselect"
      ? JSON.stringify({ choices: parsed.data.choices ?? [] })
      : null;

  const field = await prisma.fieldDefinition.create({
    data: {
      boardId,
      key,
      label: parsed.data.label,
      type: parsed.data.type,
      required: parsed.data.required ?? false,
      optionsJson,
      order: (last?.order ?? -1) + 1,
    },
  });
  return NextResponse.json(field);
}
