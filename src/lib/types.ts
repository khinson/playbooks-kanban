export type FieldType =
  | "text"
  | "longtext"
  | "number"
  | "select"
  | "multiselect"
  | "date"
  | "url"
  | "file";

export interface FieldOptions {
  choices?: string[];
}

export type DeclaredInputType = "text" | "select" | "file";

export interface DeclaredInput {
  id: string;
  label: string;
  type: DeclaredInputType;
  required?: boolean;
  options?: string[];
  description?: string;
}

export type MappingKind = "field" | "taskMeta" | "literal" | "unset";
export type TaskMetaKey = "id" | "code" | "title" | "description" | "columnName" | "boardName";

export interface MappingEntry {
  kind: MappingKind;
  fieldKey?: string;
  metaKey?: TaskMetaKey;
  literal?: string;
}

export type InputMapping = Record<string, MappingEntry>;

export interface FileFieldValue {
  uploadId: string;
  filename: string;
  mimetype?: string;
  size?: number;
}

export function isFileFieldValue(v: unknown): v is FileFieldValue {
  return (
    !!v &&
    typeof v === "object" &&
    "uploadId" in v &&
    typeof (v as { uploadId: unknown }).uploadId === "string"
  );
}

export type RunStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "stopped"
  | "awaiting_user_response"
  | "error";

export const TERMINAL_STATUSES: ReadonlySet<RunStatus> = new Set([
  "completed",
  "failed",
  "stopped",
  "awaiting_user_response",
  "error",
]);

export interface DeliverableManifestEntry {
  filename: string;
  size?: number;
  mime?: string;
  description?: string;
}

export interface DeliverableManifest {
  files?: DeliverableManifestEntry[];
  [key: string]: unknown;
}
