import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { uploadsDir, MAX_UPLOAD_BYTES } from "@/lib/uploads";

const BodySchema = z.object({
  runFileId: z.string(),
});

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-]+/g, "_");
  if (!base || base === "." || base === "..") return "file";
  return base.slice(0, 180);
}

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const runFile = await prisma.runFile.findUnique({
    where: { id: parsed.data.runFileId },
  });
  if (!runFile) {
    return NextResponse.json({ error: "run_file_not_found" }, { status: 404 });
  }
  if (runFile.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        error: `File exceeds ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB limit`,
      },
      { status: 413 },
    );
  }

  let data: Buffer;
  try {
    data = await fs.readFile(runFile.storagePath);
  } catch {
    return NextResponse.json({ error: "file_missing" }, { status: 410 });
  }

  const dir = uploadsDir();
  await fs.mkdir(dir, { recursive: true });
  const id = randomBytes(12).toString("hex");
  const filename = sanitizeFilename(runFile.filename);
  const storagePath = path.join(dir, `${id}__${filename}`);
  await fs.writeFile(storagePath, data);

  const record = await prisma.upload.create({
    data: {
      id,
      filename,
      mimetype: runFile.mimetype,
      size: data.length,
      storagePath,
    },
  });

  return NextResponse.json({
    id: record.id,
    filename: record.filename,
    mimetype: record.mimetype,
    size: record.size,
  });
}
