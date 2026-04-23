import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(req: Request, { params }: Params) {
  const { id } = await params;
  const upload = await prisma.upload.findUnique({ where: { id } });
  if (!upload) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  let buffer: Buffer;
  try {
    buffer = await fs.readFile(upload.storagePath);
  } catch {
    return NextResponse.json({ error: "file_missing" }, { status: 410 });
  }

  const disposition =
    new URL(req.url).searchParams.get("download") === "1"
      ? "attachment"
      : "inline";

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": upload.mimetype || "application/octet-stream",
      "Content-Length": String(upload.size),
      "Content-Disposition": `${disposition}; filename="${encodeURIComponent(upload.filename)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const upload = await prisma.upload.findUnique({ where: { id } });
  if (!upload) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  try {
    await fs.unlink(upload.storagePath);
  } catch {
    // already gone on disk; continue
  }
  await prisma.upload.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
