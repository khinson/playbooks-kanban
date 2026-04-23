import fs from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import type { Prisma } from "@prisma/client";

export function deliverablesDir(): string {
  return (
    process.env.DELIVERABLES_DIR ??
    path.join(process.cwd(), "data", "deliverables")
  );
}

function sanitizeEntryName(entryName: string): string {
  const flat = entryName
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .join("__");
  const base = flat.replace(/[^\w.\- ]+/g, "_").trim();
  if (!base || base === "." || base === "..") return "";
  return base.slice(0, 180);
}

const MIME_BY_EXT: Record<string, string> = {
  txt: "text/plain",
  md: "text/markdown",
  html: "text/html",
  htm: "text/html",
  json: "application/json",
  csv: "text/csv",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};

export function guessMime(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export interface ExtractResult {
  manifestJson: string | null;
  files: Prisma.RunFileCreateManyInput[];
}

/**
 * Extract a zip's entries to disk under `{deliverablesDir}/{runId}/` and
 * return the entries as RunFile-ready rows plus the raw manifest.json string
 * if one was present.
 */
export async function extractZipToRunDir(
  runId: string,
  buffer: Buffer,
): Promise<ExtractResult> {
  const baseDir = deliverablesDir();
  const runDir = path.join(baseDir, runId);
  await fs.mkdir(runDir, { recursive: true });

  const out: ExtractResult = { manifestJson: null, files: [] };
  const zip = new AdmZip(buffer);

  const manifestEntry = zip.getEntry("manifest.json");
  if (manifestEntry) {
    out.manifestJson = manifestEntry.getData().toString("utf8");
  }

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    if (entry.entryName === "manifest.json") continue;
    const filename = sanitizeEntryName(entry.entryName);
    if (!filename) continue;
    const data = entry.getData();
    const storagePath = path.join(runDir, filename);
    await fs.mkdir(path.dirname(storagePath), { recursive: true });
    await fs.writeFile(storagePath, data);
    out.files.push({
      runId,
      filename,
      mimetype: guessMime(filename),
      size: data.length,
      storagePath,
    });
  }

  return out;
}
