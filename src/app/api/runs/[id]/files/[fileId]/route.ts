import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

interface Params {
  params: Promise<{ id: string; fileId: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { id: runId, fileId } = await params;
  const file = await prisma.runFile.findUnique({ where: { id: fileId } });
  if (!file || file.runId !== runId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  try {
    const buffer = await fs.readFile(file.storagePath);
    const url = new URL(request.url);
    const forceDownload = url.searchParams.get("download") === "1";
    const disposition = `${forceDownload ? "attachment" : "inline"}; filename="${file.filename.replace(/"/g, "")}"`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": file.mimetype || "application/octet-stream",
        "Content-Disposition": disposition,
        "Content-Length": String(file.size),
      },
    });
  } catch {
    return NextResponse.json({ error: "file_missing" }, { status: 410 });
  }
}
