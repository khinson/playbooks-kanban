import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const MappingEntrySchema = z.object({
  kind: z.enum(["field", "taskMeta", "literal", "unset"]),
  fieldKey: z.string().optional(),
  metaKey: z
    .enum(["id", "code", "title", "description", "columnName", "boardName"])
    .optional(),
  literal: z.string().optional(),
});

const UpsertSchema = z.object({
  playbookId: z.string().min(1),
  autoTrigger: z.boolean(),
  inputMapping: z.record(z.string(), MappingEntrySchema),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, { params }: Params) {
  const { id: columnId } = await params;
  const json = await request.json();
  const parsed = UpsertSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const cp = await prisma.columnPlaybook.upsert({
    where: { columnId },
    create: {
      columnId,
      playbookId: parsed.data.playbookId,
      autoTrigger: parsed.data.autoTrigger,
      inputMappingJson: JSON.stringify(parsed.data.inputMapping),
    },
    update: {
      playbookId: parsed.data.playbookId,
      autoTrigger: parsed.data.autoTrigger,
      inputMappingJson: JSON.stringify(parsed.data.inputMapping),
    },
  });
  return NextResponse.json(cp);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id: columnId } = await params;
  await prisma.columnPlaybook.deleteMany({ where: { columnId } });
  return NextResponse.json({ ok: true });
}
