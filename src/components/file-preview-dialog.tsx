"use client";

import { Suspense, lazy, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, ExternalLink, X, AlertCircle } from "lucide-react";
import {
  detectPreviewKind,
  type PreviewKind,
} from "@/lib/preview";

const MarkdownView = lazy(() =>
  import("./markdown-view").then((m) => ({ default: m.MarkdownView })),
);

const DocxView = lazy(() =>
  import("./docx-view").then((m) => ({ default: m.DocxView })),
);

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filename: string;
  mimetype?: string;
  src: string;
  downloadHref: string;
}

export function FilePreviewDialog({
  open,
  onOpenChange,
  filename,
  mimetype,
  src,
  downloadHref,
}: Props) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const kind: PreviewKind = detectPreviewKind(mimetype, filename);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => onOpenChange(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 60,
              background: "rgba(12, 10, 9, 0.45)",
              backdropFilter: "blur(2px)",
            }}
          />
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 70,
              display: "grid",
              placeItems: "center",
              padding: 24,
              pointerEvents: "none",
            }}
            onClick={() => onOpenChange(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              role="dialog"
              aria-modal="true"
              aria-label={`Preview ${filename}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                pointerEvents: "auto",
                width: "min(1100px, 92vw)",
                height: "min(860px, 88vh)",
                display: "flex",
                flexDirection: "column",
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: "var(--radius-lg)",
                boxShadow: "var(--shadow-lg)",
                overflow: "hidden",
              }}
            >
              <header className="h-12 px-4 border-b border-[var(--color-border)] flex items-center gap-3 shrink-0">
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[13px] font-medium truncate"
                    title={filename}
                  >
                    {filename}
                  </div>
                  <div className="text-[11px] text-[var(--color-fg-subtle)] truncate">
                    {mimetype || "file"}
                  </div>
                </div>
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                  title="Open in new tab"
                >
                  <ExternalLink size={12} />
                </a>
                <a
                  href={downloadHref}
                  download={filename}
                  className="btn btn-secondary btn-sm"
                >
                  <Download size={12} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="btn btn-ghost btn-sm"
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </header>

              <div className="flex-1 min-h-0 bg-[var(--color-surface-sunk)]/40">
                {kind === "pdf" && <PdfView src={src} filename={filename} />}
                {kind === "markdown" && (
                  <Suspense fallback={<CenteredLoading label="Loading preview…" />}>
                    <MarkdownView src={src} />
                  </Suspense>
                )}
                {kind === "docx" && (
                  <Suspense fallback={<CenteredLoading label="Loading preview…" />}>
                    <DocxView src={src} />
                  </Suspense>
                )}
                {kind === "unsupported" && (
                  <UnsupportedView
                    filename={filename}
                    mimetype={mimetype}
                    downloadHref={downloadHref}
                  />
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

function PdfView({ src, filename }: { src: string; filename: string }) {
  return (
    <iframe
      src={src}
      title={filename}
      className="w-full h-full border-0 bg-white"
    />
  );
}

function UnsupportedView({
  filename,
  mimetype,
  downloadHref,
}: {
  filename: string;
  mimetype?: string;
  downloadHref: string;
}) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="w-10 h-10 rounded-full bg-[var(--color-warning-bg)] text-[var(--color-warning)] flex items-center justify-center">
        <AlertCircle size={18} />
      </div>
      <div>
        <div className="text-[13.5px] font-medium">Preview not available</div>
        <div className="text-[12px] text-[var(--color-fg-muted)] mt-1">
          {mimetype || "This file type"} cannot be previewed in the browser yet.
        </div>
      </div>
      <a
        href={downloadHref}
        download={filename}
        className="btn btn-primary btn-sm"
      >
        <Download size={12} /> Download {filename}
      </a>
    </div>
  );
}

function CenteredLoading({ label }: { label: string }) {
  return (
    <div className="h-full flex items-center justify-center">
      <span className="text-[12.5px] text-[var(--color-fg-muted)]">{label}</span>
    </div>
  );
}
