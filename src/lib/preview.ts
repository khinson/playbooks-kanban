export type PreviewKind = "pdf" | "markdown" | "docx" | "unsupported";

const MARKDOWN_EXTENSIONS = new Set([
  "md",
  "markdown",
  "mdown",
  "mkd",
  "mkdn",
]);

const MARKDOWN_MIMETYPES = new Set([
  "text/markdown",
  "text/x-markdown",
]);

const DOCX_MIMETYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function extensionOf(filename: string): string {
  const i = filename.lastIndexOf(".");
  if (i < 0) return "";
  return filename.slice(i + 1).toLowerCase();
}

export function detectPreviewKind(
  mimetype: string | null | undefined,
  filename: string | null | undefined,
): PreviewKind {
  const mt = (mimetype ?? "").toLowerCase();
  const ext = extensionOf(filename ?? "");

  if (mt === "application/pdf" || ext === "pdf") return "pdf";
  if (MARKDOWN_MIMETYPES.has(mt) || MARKDOWN_EXTENSIONS.has(ext)) {
    return "markdown";
  }
  if (mt === DOCX_MIMETYPE || ext === "docx") return "docx";
  return "unsupported";
}

export function isPreviewable(
  mimetype: string | null | undefined,
  filename: string | null | undefined,
): boolean {
  return detectPreviewKind(mimetype, filename) !== "unsupported";
}
