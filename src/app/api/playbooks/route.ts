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

const CreatePlaybookSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().nullable(),
  playbookId: z.string().min(1),
  apiKey: z.string().min(1),
  declaredInputs: z.array(DeclaredInputSchema).optional(),
});

export async function GET() {
  const playbooks = await prisma.playbook.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { columnAssignments: true } } },
  });
  return NextResponse.json(playbooks);
}

export async function POST(request: Request) {
  const json = await request.json();
  const parsed = CreatePlaybookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const playbook = await prisma.playbook.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      playbookId: parsed.data.playbookId,
      apiKey: parsed.data.apiKey,
      declaredInputsJson: JSON.stringify(parsed.data.declaredInputs ?? []),
    },
  });
  return NextResponse.json(playbook);
}
