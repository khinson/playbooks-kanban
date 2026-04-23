export const RUN_FILE_DRAG_MIME = "application/x-writer-run-file";

export interface RunFileDragPayload {
  runFileId: string;
  runId: string;
  filename: string;
  mimetype: string;
  size: number;
}

export function readRunFileDragPayload(
  dataTransfer: DataTransfer,
): RunFileDragPayload | null {
  const raw = dataTransfer.getData(RUN_FILE_DRAG_MIME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RunFileDragPayload;
    if (typeof parsed?.runFileId === "string") return parsed;
    return null;
  } catch {
    return null;
  }
}
