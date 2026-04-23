import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { prisma } from "./db";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB

export function uploadsDir() {
  return (
    process.env.UPLOADS_DIR ?? path.join(process.cwd(), "data", "uploads")
  );
}

export function appBaseUrl(): string {
  const raw = process.env.APP_BASE_URL;
  if (raw) return raw.replace(/\/$/, "");
  const port = process.env.PORT ?? "8000";
  return `http://localhost:${port}`;
}

export function uploadUrl(uploadId: string): string {
  return `${appBaseUrl()}/api/uploads/${uploadId}`;
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-]+/g, "_");
  if (!base || base === "." || base === "..") return "file";
  return base.slice(0, 180);
}

export interface SavedUpload {
  id: string;
  filename: string;
  mimetype: string;
  size: number;
}

export async function saveUpload(file: File): Promise<SavedUpload> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `File exceeds ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB limit`,
    );
  }
  const dir = uploadsDir();
  await fs.mkdir(dir, { recursive: true });
  const id = randomBytes(12).toString("hex");
  const filename = sanitizeFilename(file.name || "file");
  const storagePath = path.join(dir, `${id}__${filename}`);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(storagePath, buffer);
  const record = await prisma.upload.create({
    data: {
      id,
      filename,
      mimetype: file.type || "application/octet-stream",
      size: buffer.byteLength,
      storagePath,
    },
  });
  return {
    id: record.id,
    filename: record.filename,
    mimetype: record.mimetype,
    size: record.size,
  };
}
