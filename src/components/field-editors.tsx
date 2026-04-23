"use client";

import { useRef, useState } from "react";
import { Eye, Paperclip, Upload as UploadIcon, Trash2 } from "lucide-react";
import { safeParse, cn } from "@/lib/utils";
import { isFileFieldValue, type FileFieldValue } from "@/lib/types";
import { RUN_FILE_DRAG_MIME, readRunFileDragPayload } from "@/lib/dnd";
import { isPreviewable } from "@/lib/preview";
import { FilePreviewDialog } from "./file-preview-dialog";

export interface FieldDef {
  key: string;
  label: string;
  type: string;
  optionsJson: string | null;
}

export function FieldEditor({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const opts = safeParse<{ choices?: string[] }>(field.optionsJson, {});

  if (field.type === "file") {
    return (
      <div className="block col-span-2">
        <span className="label">{field.label}</span>
        <FileFieldEditor
          value={isFileFieldValue(value) ? value : null}
          onChange={(v) => onChange(v)}
        />
      </div>
    );
  }

  const v = (value ?? "") as string;

  return (
    <label className="block">
      <span className="label">{field.label}</span>
      {field.type === "longtext" ? (
        <textarea
          value={v}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="textarea text-[13px]"
        />
      ) : field.type === "select" ? (
        <select
          value={v}
          onChange={(e) => onChange(e.target.value)}
          className="select"
        >
          <option value="">—</option>
          {(opts.choices ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      ) : field.type === "date" ? (
        <input
          type="date"
          value={v}
          onChange={(e) => onChange(e.target.value)}
          className="input"
        />
      ) : field.type === "number" ? (
        <input
          type="number"
          value={v}
          onChange={(e) =>
            onChange(e.target.value === "" ? "" : Number(e.target.value))
          }
          className="input"
        />
      ) : field.type === "url" ? (
        <input
          type="url"
          value={v}
          onChange={(e) => onChange(e.target.value)}
          className="input"
          placeholder="https://"
        />
      ) : (
        <input
          type="text"
          value={v}
          onChange={(e) => onChange(e.target.value)}
          className="input"
        />
      )}
    </label>
  );
}

export function FileFieldEditor({
  value,
  onChange,
}: {
  value: FileFieldValue | null;
  onChange: (v: FileFieldValue | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const dragDepthRef = useRef(0);

  async function pickAndUpload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Upload failed (${res.status})`);
      }
      const saved = (await res.json()) as {
        id: string;
        filename: string;
        mimetype: string;
        size: number;
      };
      onChange({
        uploadId: saved.id,
        filename: saved.filename,
        mimetype: saved.mimetype,
        size: saved.size,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function adoptRunFile(runFileId: string) {
    setUploading(true);
    setError(null);
    try {
      const res = await fetch("/api/uploads/from-run-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runFileId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Attach failed (${res.status})`);
      }
      const saved = (await res.json()) as {
        id: string;
        filename: string;
        mimetype: string;
        size: number;
      };
      onChange({
        uploadId: saved.id,
        filename: saved.filename,
        mimetype: saved.mimetype,
        size: saved.size,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Attach failed");
    } finally {
      setUploading(false);
    }
  }

  function isRunFileDrag(e: React.DragEvent) {
    return e.dataTransfer.types.includes(RUN_FILE_DRAG_MIME);
  }
  function isOsFileDrag(e: React.DragEvent) {
    return e.dataTransfer.types.includes("Files");
  }

  function onDragEnter(e: React.DragEvent) {
    if (!isRunFileDrag(e) && !isOsFileDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDropActive(true);
  }
  function onDragOver(e: React.DragEvent) {
    if (!isRunFileDrag(e) && !isOsFileDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }
  function onDragLeave(e: React.DragEvent) {
    if (!isRunFileDrag(e) && !isOsFileDrag(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDropActive(false);
  }
  function onDrop(e: React.DragEvent) {
    if (!isRunFileDrag(e) && !isOsFileDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDropActive(false);
    const runFile = readRunFileDragPayload(e.dataTransfer);
    if (runFile) {
      adoptRunFile(runFile.runFileId);
      return;
    }
    const f = e.dataTransfer.files?.[0];
    if (f) pickAndUpload(f);
  }

  const inputId = `file-input-${Math.random().toString(36).slice(2, 8)}`;

  if (value) {
    const inlineHref = `/api/uploads/${value.uploadId}`;
    const downloadHref = `${inlineHref}?download=1`;
    const canPreview = isPreviewable(value.mimetype, value.filename);
    return (
      <>
        <div
          className={cn(
            "card p-2.5 flex items-center gap-2 transition",
            dropActive &&
              "ring-2 ring-[var(--color-violet-border)] border-[var(--color-violet-border)] bg-[var(--color-violet-bg)]/30",
            uploading && "opacity-60",
          )}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <div className="w-8 h-8 rounded-md bg-[var(--color-violet-bg)] text-[var(--color-violet-active)] flex items-center justify-center shrink-0">
            <Paperclip size={14} />
          </div>
          <div className="flex-1 min-w-0">
            <a
              href={downloadHref}
              className="text-[13px] font-medium truncate block hover:text-[var(--color-violet-active)]"
              title={value.filename}
            >
              {value.filename}
            </a>
            <div className="text-[11px] text-[var(--color-fg-muted)]">
              {value.mimetype || "file"}
              {value.size ? ` · ${formatBytes(value.size)}` : ""}
              {uploading ? " · updating…" : ""}
            </div>
          </div>
          {canPreview && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="btn btn-ghost btn-xs"
              title="Preview"
            >
              <Eye size={11} />
            </button>
          )}
          <label htmlFor={inputId} className="btn btn-ghost btn-xs cursor-pointer" title="Replace">
            <UploadIcon size={11} />
          </label>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="btn btn-ghost btn-xs"
            title="Remove"
          >
            <Trash2 size={11} />
          </button>
          <input
            id={inputId}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) pickAndUpload(f);
              e.target.value = "";
            }}
          />
        </div>
        {canPreview && (
          <FilePreviewDialog
            open={previewOpen}
            onOpenChange={setPreviewOpen}
            filename={value.filename}
            mimetype={value.mimetype}
            src={inlineHref}
            downloadHref={downloadHref}
          />
        )}
      </>
    );
  }

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <label
        htmlFor={inputId}
        className={cn(
          "border border-dashed rounded-[6px] px-3 py-4 flex items-center justify-center gap-2 text-[12.5px] cursor-pointer transition",
          dropActive
            ? "border-[var(--color-violet-border)] bg-[var(--color-violet-bg)]/50 text-[var(--color-violet-active)]"
            : "border-[var(--color-border)] text-[var(--color-fg-muted)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)]",
          uploading && "pointer-events-none opacity-60",
        )}
      >
        <UploadIcon size={13} />
        <span>
          {uploading
            ? "Uploading…"
            : dropActive
              ? "Drop to attach"
              : "Click to upload or drop a deliverable"}
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) pickAndUpload(f);
          e.target.value = "";
        }}
      />
      {error && (
        <p className="text-[11px] text-[var(--color-danger)] mt-1.5">{error}</p>
      )}
    </div>
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
