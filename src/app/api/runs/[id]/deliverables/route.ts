import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const run = await prisma.playbookRun.findUnique({ where: { id } });
  if (!run || !run.deliverablesPath) {
    return NextResponse.json({ error: "no_deliverables" }, { status: 404 });
  }
  try {
    const buffer = await fs.readFile(run.deliverablesPath);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="run-${id}.zip"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "file_missing" }, { status: 410 });
  }
}
