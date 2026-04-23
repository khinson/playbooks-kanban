# Playbook webhooks (calling playbooks via HTTP)

Playbook webhooks let you run a playbook from *any* system that can make an HTTP request: a CI job, a backend service, a cron task, Zapier-style automation, or a script on your laptop. You send inputs to a playbook, get back a `thread_id`, then poll for completion and optionally download deliverables.

This doc focuses on the **public webhook API**: how to authenticate, how to structure requests (including file uploads), and how to build robust “trigger → poll → download” workflows.

## Common use cases

- **Backend automation**: run a playbook from your app after a user action (e.g., “summarize this ticket”, “generate a report”).
- **CI/CD and ops**: trigger playbooks from pipelines (e.g., release notes, incident summaries, on-call handoffs).
- **Document processing**: upload files (PDFs, spreadsheets, images) and route them through a playbook.
- **Scheduled jobs**: run nightly/weekly playbooks (e.g., compliance checks, content refresh).
- **Integrations**: connect external tools that can send webhooks (via an intermediate service you control).

## Prerequisites

- **A playbook you can run**: the webhook call targets a specific playbook ID.
- **Webhook enabled + active**: in the app UI for the playbook, enable the webhook and ensure it’s active.
- **Webhook API key**: treat this like a password.
  - Copy it immediately when it’s shown.
  - Store it in a secret manager (not in source control).
  - Rotate it if you suspect exposure.

### Runtime and library requirements for examples

- **Bash / cURL examples**
  - Required: `bash`, `curl`
  - Advanced Bash runner also requires: `jq`
- **Python examples**
  - Required: Python `3.10+` and the `requests` library
  - Install: `pip install requests`
- **TypeScript examples**
  - Required: Node `18+` (native `fetch`, `FormData`, `Blob`)
  - If running TypeScript directly, use a TS runner such as `tsx`

## Security model (what to expect)

- **Authentication**: via `Authorization: Bearer <API_KEY>` header.
- **No key in URL**: do not put secrets in query params.
- **Failure behavior**: requests with missing/invalid keys may return “not found” responses to avoid leaking whether a playbook exists.

## API overview

All webhook runs follow the same pattern:

1. **Trigger** a run (returns a `thread_id`)
2. **Poll** run status until it reaches a terminal state
3. **Download deliverables** (optional)

### Trigger a run

`POST /webhook/triggers/playbook/{playbook_id}`

Returns JSON containing:

```json
{ "thread_id": "<uuid>", "status": "running" }
```

### Poll status

`GET /webhook/triggers/playbook/{playbook_id}/threads/{thread_id}/status`

Returns JSON like:

```json
{
  "thread_id": "<uuid>",
  "status": "running",
  "started_at": "2026-02-26T12:34:56.000000+00:00",
  "completed_at": null,
  "error": null,
  "deliverables": {
    "state": null,
    "expected_count": null,
    "succeeded_count": null,
    "failed_count": null,
    "error": null
  }
}
```

The response includes a `Retry-After` header you can use as a polling interval hint.

### Download deliverables (optional)

`GET /webhook/triggers/playbook/{playbook_id}/threads/{thread_id}/deliverables`

Possible outcomes:

- **`200 application/zip`**: a ZIP download containing deliverables plus a `manifest.json`.
- **`202`**: deliverables are not ready yet (use `Retry-After` and try again).
- **`200 application/json`**: the run completed but there’s nothing downloadable (for example, the playbook produced no downloadable deliverables).

## Request payloads

### Inputs array

Webhook calls use an `inputs` array:

```json
{
  "inputs": [
    { "id": "query", "value": ["Summarize this ticket"] },
    { "id": "priority", "value": ["P1"] }
  ]
}
```

- **`id`**: string, required, must be non-empty, must be unique within the request.
- **`value`**: any JSON value. Many clients send arrays (e.g. `["text"]`) for consistency across variable types.

### Event variables are not populated

If your playbook references **event variables** (inputs provided by triggers), webhook requests **won’t populate those automatically**. For webhook-first playbooks, prefer explicit inputs (text, number, select, file upload, etc.) or set safe defaults in your playbook.

## File uploads

To upload files, use **`multipart/form-data`** with:

- A `data` field containing JSON (as a string)
- One or more `files` fields containing the uploaded files

In `data.inputs[*].value`, reference an uploaded file using:

```json
{ "id": "document", "value": ["file:report.pdf"] }
```

Notes:

- The `file:<filename>` reference must match the uploaded filename (basename). If you send `C:\path\report.pdf` or `/tmp/report.pdf`, only `report.pdf` is used for matching.
- **Duplicate upload filenames are rejected**.
- A single uploaded file can be referenced by **at most one** input `id`.
- If you reference a file but don’t upload it, the request fails with a `400`.

## Limits and requirements

Webhook limits are enforced so your integration can fail fast and predictably:

- **Max files per request**: 25
- **Max file size**: 100 MB per file
- **Max total upload size**: 500 MB across all files in a request
- **Max deliverables ZIP size**: 500 MB (downloads above this limit fail)

Practical guidance:

- If you’re uploading large files, prefer **a smaller set of files** and avoid sending duplicates.
- Use **timeouts** on your HTTP client and implement retries for transient failures.
- Use the server’s `Retry-After` header when polling status or deliverables.

## Basic examples

### cURL (JSON, no files)

```bash
curl "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  --data-raw '{
    "inputs": [
      { "id": "query", "value": ["Summarize this ticket"] }
    ]
  }'
```

### cURL (multipart with files)

```bash
curl "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID" \
  -X POST \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F 'data={"inputs":[{"id":"query","value":["Extract key facts"]},{"id":"document","value":["file:report.pdf"]}]}' \
  -F 'files=@report.pdf'
```

### Python (requests, JSON)

```python
import requests

url = "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID"
headers = {"Authorization": "Bearer YOUR_API_KEY", "Content-Type": "application/json"}

payload = {
    "inputs": [
        {"id": "query", "value": ["Summarize this ticket"]},
    ]
}

res = requests.post(url, headers=headers, json=payload, timeout=30)
res.raise_for_status()
print(res.json())  # { "thread_id": "...", "status": "running" }
```

### TypeScript (fetch, JSON)

```ts
const url = "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID";

const payload = {
  inputs: [{ id: "query", value: ["Summarize this ticket"] }],
};

const res = await fetch(url, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.PLAYBOOK_WEBHOOK_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

if (!res.ok) throw new Error(await res.text());
const data = await res.json(); // { thread_id, status }
console.log(data.thread_id);
```

## Advanced example: trigger → poll → download deliverables

Webhook runs are asynchronous. Your integration should:

- Trigger once
- Poll status until terminal
- If completed, try downloading deliverables (and retry if the server returns `202`)

### Terminal statuses

You’ll typically treat these as “terminal”:

- `completed`
- `failed`
- `stopped`
- `awaiting_user_response` (the run needs a human to respond in the app UI)

You may also see intermediate states like `running`, and in some cases deliverables processing may continue after completion.

### TypeScript (Node 18+) end-to-end runner

```ts
import fs from "node:fs/promises";

const WEBHOOK_URL = "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID";
const API_KEY = process.env.PLAYBOOK_WEBHOOK_API_KEY!;

const TERMINAL = new Set(["completed", "failed", "stopped", "awaiting_user_response"]);

function retryAfterSeconds(headerValue: string | null, fallbackSeconds: number) {
  const n = Number(headerValue);
  return Number.isFinite(n) && n > 0 ? n : fallbackSeconds;
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function trigger() {
  const payload = { inputs: [{ id: "query", value: ["Generate deliverables"] }] };
  const res = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error(`Trigger failed (${res.status}): ${await res.text()}`);
  return (await res.json()) as { thread_id: string; status?: string };
}

async function pollStatus(threadId: string) {
  for (;;) {
    const res = await fetch(`${WEBHOOK_URL}/threads/${threadId}/status`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    if (!res.ok) throw new Error(`Status failed (${res.status}): ${await res.text()}`);
    const body = (await res.json()) as { status: string };
    if (TERMINAL.has(body.status)) return body.status;

    const retryAfter = retryAfterSeconds(res.headers.get("Retry-After"), 60);
    await sleep(retryAfter * 1000);
  }
}

async function downloadDeliverables(threadId: string) {
  for (;;) {
    const res = await fetch(`${WEBHOOK_URL}/threads/${threadId}/deliverables`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });

    if (res.status === 202) {
      const retryAfter = retryAfterSeconds(res.headers.get("Retry-After"), 60);
      await sleep(retryAfter * 1000);
      continue;
    }

    if (res.status !== 200) throw new Error(`Deliverables failed (${res.status}): ${await res.text()}`);

    const contentType = res.headers.get("Content-Type") ?? "";
    if (contentType.startsWith("application/zip")) {
      const buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile("deliverables.zip", buf);
      return;
    }

    // JSON body means “no downloadable ZIP”; log it and stop.
    console.log(await res.json());
    return;
  }
}

const { thread_id } = await trigger();
const status = await pollStatus(thread_id);

if (status === "completed") {
  await downloadDeliverables(thread_id);
} else {
  console.log("Run finished:", status);
}
```

### Bash (cURL + jq) end-to-end runner

This is a compact version of the downloadable Bash runner pattern:

- Uses `jq` to build JSON safely
- Uses `Retry-After` when polling status and deliverables
- Detects ZIP vs JSON deliverables responses

```bash
#!/usr/bin/env bash
set -euo pipefail

WEBHOOK_URL="https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID"
API_KEY="YOUR_API_KEY"

DEFAULT_RETRY_AFTER_SECONDS=60
MAX_POLL_ATTEMPTS=300
MAX_DOWNLOAD_ATTEMPTS=300

PAYLOAD_JSON="$(jq -cn --arg q "Generate deliverables" '{ inputs: [ { id: "query", value: [ $q ] } ] }')"

# 1) Trigger
TRIGGER_BODY="$(mktemp)"
TRIGGER_HEADERS="$(mktemp)"
HTTP_CODE="$(
  curl -sS -D "$TRIGGER_HEADERS" -o "$TRIGGER_BODY" -w "%{http_code}" \
    "$WEBHOOK_URL" \
    -X POST \
    -H "Authorization: Bearer $API_KEY" \
    -H "Content-Type: application/json" \
    --data-raw "$PAYLOAD_JSON"
)"
if [[ "$HTTP_CODE" != "200" && "$HTTP_CODE" != "201" ]]; then
  echo "Trigger failed ($HTTP_CODE):"; cat "$TRIGGER_BODY"; exit 1
fi
THREAD_ID="$(jq -er '.thread_id | select(type=="string" and length>0)' "$TRIGGER_BODY")"
rm -f "$TRIGGER_BODY" "$TRIGGER_HEADERS"
echo "Run started: $THREAD_ID"

# 2) Poll status
STATUS="running"
for ((attempt=1; attempt<=MAX_POLL_ATTEMPTS; attempt++)); do
  BODY="$(mktemp)"; HEADERS="$(mktemp)"
  CODE="$(
    curl -sS -D "$HEADERS" -o "$BODY" -w "%{http_code}" \
      "$WEBHOOK_URL/threads/$THREAD_ID/status" \
      -H "Authorization: Bearer $API_KEY"
  )"
  if [[ "$CODE" != "200" ]]; then
    echo "Status failed ($CODE):"; cat "$BODY"; exit 1
  fi
  STATUS="$(jq -er '.status | select(type=="string" and length>0)' "$BODY")"
  echo "[$attempt/$MAX_POLL_ATTEMPTS] Status: $STATUS"
  rm -f "$BODY"

  if [[ "$STATUS" == "completed" || "$STATUS" == "failed" || "$STATUS" == "stopped" || "$STATUS" == "awaiting_user_response" ]]; then
    rm -f "$HEADERS"
    break
  fi

  RETRY_AFTER="$(awk 'tolower($1)=="retry-after:"{print $2}' "$HEADERS" | tr -d '\r')"
  rm -f "$HEADERS"
  sleep "${RETRY_AFTER:-$DEFAULT_RETRY_AFTER_SECONDS}"
done

if [[ "$STATUS" == "awaiting_user_response" ]]; then
  echo "Awaiting user response; open the thread in the app to continue."
  exit 0
fi
if [[ "$STATUS" == "failed" || "$STATUS" == "stopped" ]]; then
  echo "Run finished with status=$STATUS"
  exit 1
fi
if [[ "$STATUS" != "completed" ]]; then
  echo "Run finished with status=$STATUS; skipping deliverables download."
  exit 0
fi

# 3) Download deliverables
for ((i=1; i<=MAX_DOWNLOAD_ATTEMPTS; i++)); do
  BODY="$(mktemp)"; HEADERS="$(mktemp)"
  CODE="$(
    curl -sS -D "$HEADERS" -o "$BODY" -w "%{http_code}" \
      "$WEBHOOK_URL/threads/$THREAD_ID/deliverables" \
      -H "Authorization: Bearer $API_KEY"
  )"
  if [[ "$CODE" == "202" ]]; then
    RETRY_AFTER="$(awk 'tolower($1)=="retry-after:"{print $2}' "$HEADERS" | tr -d '\r')"
    rm -f "$BODY" "$HEADERS"
    sleep "${RETRY_AFTER:-$DEFAULT_RETRY_AFTER_SECONDS}"
    continue
  fi
  if [[ "$CODE" != "200" ]]; then
    echo "Deliverables failed ($CODE):"; cat "$BODY"; exit 1
  fi
  CONTENT_TYPE="$(awk 'tolower($1)=="content-type:"{print $2}' "$HEADERS" | tr -d '\r')"
  rm -f "$HEADERS"
  if echo "$CONTENT_TYPE" | grep -qi "application/zip"; then
    mv "$BODY" "deliverables.zip"
    echo "Saved deliverables.zip"
    exit 0
  fi
  echo "No downloadable ZIP deliverables:"
  cat "$BODY"
  rm -f "$BODY"
  exit 0
done
echo "Timed out waiting for deliverables"
exit 1
```

### Python (requests) end-to-end runner

This mirrors the downloadable Python runner pattern: parse `Retry-After`, handle terminal statuses, and download `deliverables.zip` when the server returns a ZIP.

```python
import sys
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

import requests

WEBHOOK_URL = "https://YOUR_HOST/webhook/triggers/playbook/PLAYBOOK_ID"
API_KEY = "YOUR_API_KEY"

POLL_INTERVAL_SECONDS = 60
MAX_POLL_ATTEMPTS = 300
MAX_DOWNLOAD_ATTEMPTS = 300
OUTPUT_ZIP = Path("deliverables.zip")
TERMINAL_STATUSES = {"completed", "failed", "stopped", "awaiting_user_response"}


def die(message: str, code: int = 1) -> None:
    print(message, file=sys.stderr)
    raise SystemExit(code)


def parse_retry_after(header: str | None) -> int:
    if not header:
        return POLL_INTERVAL_SECONDS
    header_value = header.strip()
    if not header_value:
        return POLL_INTERVAL_SECONDS
    try:
        seconds = int(header_value)
        if seconds > 0:
            return seconds
    except (TypeError, ValueError):
        pass
    try:
        retry_time = parsedate_to_datetime(header_value)
        if retry_time.tzinfo is None:
            retry_time = retry_time.replace(tzinfo=timezone.utc)
        seconds = int((retry_time - datetime.now(timezone.utc)).total_seconds())
        return seconds if seconds > 0 else POLL_INTERVAL_SECONDS
    except Exception:
        return POLL_INTERVAL_SECONDS


session = requests.Session()
headers = {"Authorization": f"Bearer {API_KEY}"}

# 1) Trigger
payload = {"inputs": [{"id": "query", "value": ["Generate deliverables"]}]}
resp = session.post(
    WEBHOOK_URL,
    headers={**headers, "Content-Type": "application/json"},
    json=payload,
    timeout=30,
)
if resp.status_code < 200 or resp.status_code >= 300:
    die(f"Trigger failed ({resp.status_code}): {resp.text}")
trigger_json = resp.json()
thread_id = trigger_json.get("thread_id")
if not thread_id:
    die(f"Trigger response missing thread_id: {trigger_json}")
print("Run started:", thread_id)

# 2) Poll status
status = "running"
for attempt in range(1, MAX_POLL_ATTEMPTS + 1):
    s = session.get(f"{WEBHOOK_URL}/threads/{thread_id}/status", headers=headers, timeout=30)
    if s.status_code < 200 or s.status_code >= 300:
        die(f"Status failed ({s.status_code}): {s.text}")
    status_json = s.json()
    status = status_json.get("status") or ""
    if not status:
        die(f"Status response missing status: {status_json}")
    print(f"[{attempt}/{MAX_POLL_ATTEMPTS}] Status: {status}")
    if status in TERMINAL_STATUSES:
        break
    time.sleep(parse_retry_after(s.headers.get("Retry-After")))
else:
    die("Timed out waiting for completion")

if status == "awaiting_user_response":
    print("Awaiting user response; open the thread in the app to continue.")
    raise SystemExit(0)
if status in {"failed", "stopped"}:
    die(f"Run finished with status={status}")
if status != "completed":
    print(f"Run finished with status={status}; skipping deliverables download.")
    raise SystemExit(0)

# 3) Download deliverables
for _ in range(MAX_DOWNLOAD_ATTEMPTS):
    dl = session.get(f"{WEBHOOK_URL}/threads/{thread_id}/deliverables", headers=headers, timeout=300)
    if dl.status_code == 202:
        time.sleep(parse_retry_after(dl.headers.get("Retry-After")))
        continue
    if dl.status_code != 200:
        die(f"Deliverables failed ({dl.status_code}): {dl.text}")

    content_type = dl.headers.get("Content-Type", "")
    if content_type.startswith("application/zip"):
        OUTPUT_ZIP.write_bytes(dl.content)
        print(f"Saved {OUTPUT_ZIP}")
        break

    # JSON body means “no downloadable ZIP”; print and stop.
    print(dl.text)
    break
else:
    die("Timed out waiting for deliverables")
```

## Troubleshooting checklist

- **401 / missing auth**: ensure you’re sending `Authorization: Bearer ...` (not `Basic`, not `X-Api-Key`).
- **404**:
  - Your playbook ID may be wrong, *or*
  - The API key is missing/invalid/inactive (rotate and try again).
- **400 invalid payload**:
  - Duplicate input IDs
  - `id` is empty/whitespace
  - `stream` was set to `true`
  - File referenced as `file:...` but not uploaded under `files`
- **413 payload too large**: reduce file count/size or split into multiple runs.
- **Stuck polling**: respect `Retry-After`, set client timeouts, and add an overall max duration for your workflow.
