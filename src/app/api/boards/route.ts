import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const CreateBoardSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().nullable(),
  codePrefix: z
    .string()
    .min(1)
    .max(6)
    .regex(/^[A-Z0-9]+$/)
    .optional(),
});

export async function GET() {
  const boards = await prisma.board.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(boards);
}

export async function POST(request: Request) {
  const json = await request.json();
  const parsed = CreateBoardSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }
  const { name, description, codePrefix } = parsed.data;
  const board = await prisma.board.create({
    data: {
      name,
      description: description ?? null,
      codePrefix: codePrefix ?? "TASK",
      columns: {
        create: [
          { name: "Backlog", order: 0 },
          { name: "In progress", order: 1 },
          { name: "Review", order: 2 },
          { name: "Done", order: 3 },
        ],
      },
      fields: {
        create: [
          { key: "priority", label: "Priority", type: "select", order: 0, optionsJson: JSON.stringify({ choices: ["P0", "P1", "P2", "P3"] }) },
          { key: "owner", label: "Owner", type: "text", order: 1 },
          { key: "due", label: "Due date", type: "date", order: 2 },
        ],
      },
    },
  });
  return NextResponse.json(board);
}
