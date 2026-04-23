import type { Playbook } from "@prisma/client";

export interface PlaybookInput {
  id: string;
  value: unknown[];
}

export interface TriggerResponse {
  thread_id: string;
  status?: string;
}

export interface StatusResponse {
  thread_id: string;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  error?: string | null;
  deliverables?: Record<string, unknown> | null;
}

export interface DeliverablesZipResult {
  kind: "zip";
  buffer: Buffer;
}

export interface DeliverablesJsonResult {
  kind: "json";
  body: unknown;
}

export interface DeliverablesPendingResult {
  kind: "pending";
  retryAfterSeconds: number;
}

export type DeliverablesResult =
  | DeliverablesZipResult
  | DeliverablesJsonResult
  | DeliverablesPendingResult;

const DEFAULT_RETRY_AFTER_SECONDS = 30;

function buildUrl(playbook: Playbook, suffix = "") {
  const base = playbook.webhookBaseUrl.replace(/\/$/, "");
  return `${base}/webhook/triggers/playbook/${playbook.playbookId}${suffix}`;
}

function authHeaders(playbook: Playbook): HeadersInit {
  return { Authorization: `Bearer ${playbook.apiKey}` };
}

export function parseRetryAfter(
  header: string | null | undefined,
  fallback = DEFAULT_RETRY_AFTER_SECONDS,
): number {
  if (!header) return fallback;
  const trimmed = header.trim();
  if (!trimmed) return fallback;
  const asInt = Number(trimmed);
  if (Number.isFinite(asInt) && asInt > 0) return asInt;
  const asDate = Date.parse(trimmed);
  if (!Number.isNaN(asDate)) {
    const diffSec = Math.ceil((asDate - Date.now()) / 1000);
    if (diffSec > 0) return diffSec;
  }
  return fallback;
}

export interface PlaybookFileBlob {
  filename: string;
  mimetype?: string;
  data: Uint8Array | Buffer;
}

export async function triggerPlaybook(
  playbook: Playbook,
  inputs: PlaybookInput[],
  files: PlaybookFileBlob[] = [],
): Promise<TriggerResponse> {
  const url = buildUrl(playbook);
  let res: Response;
  if (files.length === 0) {
    res = await fetch(url, {
      method: "POST",
      headers: { ...authHeaders(playbook), "Content-Type": "application/json" },
      body: JSON.stringify({ inputs }),
    });
  } else {
    const form = new FormData();
    form.append("data", JSON.stringify({ inputs }));
    for (const f of files) {
      const bytes = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      // Copy into a fresh ArrayBuffer-backed view so Blob gets a standalone
      // buffer (avoids issues with SharedArrayBuffer/Node Buffer pools).
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy], {
        type: f.mimetype || "application/octet-stream",
      });
      form.append("files", blob, f.filename);
    }
    // Intentionally omit Content-Type so fetch sets the multipart boundary.
    res = await fetch(url, {
      method: "POST",
      headers: authHeaders(playbook),
      body: form,
    });
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Trigger failed (${res.status}): ${body || res.statusText}`);
  }
  return (await res.json()) as TriggerResponse;
}

export async function pollPlaybookStatus(
  playbook: Playbook,
  threadId: string,
): Promise<{ body: StatusResponse; retryAfterSeconds: number }> {
  const res = await fetch(buildUrl(playbook, `/threads/${threadId}/status`), {
    headers: authHeaders(playbook),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Status failed (${res.status}): ${body || res.statusText}`);
  }
  const body = (await res.json()) as StatusResponse;
  return {
    body,
    retryAfterSeconds: parseRetryAfter(res.headers.get("Retry-After")),
  };
}

export async function downloadPlaybookDeliverables(
  playbook: Playbook,
  threadId: string,
): Promise<DeliverablesResult> {
  const res = await fetch(buildUrl(playbook, `/threads/${threadId}/deliverables`), {
    headers: authHeaders(playbook),
  });
  if (res.status === 202) {
    return {
      kind: "pending",
      retryAfterSeconds: parseRetryAfter(res.headers.get("Retry-After")),
    };
  }
  if (res.status !== 200) {
    const body = await res.text().catch(() => "");
    throw new Error(`Deliverables failed (${res.status}): ${body || res.statusText}`);
  }
  const contentType = res.headers.get("Content-Type") ?? "";
  if (contentType.toLowerCase().startsWith("application/zip")) {
    const buffer = Buffer.from(await res.arrayBuffer());
    return { kind: "zip", buffer };
  }
  const body = await res.json().catch(async () => await res.text());
  return { kind: "json", body };
}
