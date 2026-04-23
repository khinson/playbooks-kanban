# Dispatch — Kanban for WRITER Agent Playbooks

A single-user kanban workspace where each board column can be wired to a WRITER Agent
Playbook. Drop a task into a wired column and the playbook runs automatically (or manually
via a card button), with the deliverables stored back on the task.

The app is packaged for **Agent Builder v2**: it runs as a single Next.js container on
port 8000, and uses SQLite for persistence.

## What's inside

- **Boards** with custom **Columns** (with optional WIP limits) and custom **Fields**
  (text, long text, number, select, multi-select, date, URL).
- **Playbook registry** — per-playbook webhook URL, playbook ID, API key, and a
  declared-inputs schema you control.
- **Column → Playbook automations** — for each column, choose a playbook, choose
  auto-trigger or manual trigger, and explicitly map task fields / task meta / literal
  values into each declared playbook input.
- **Run pipeline** — when a task enters a wired column the app calls
  `POST /webhook/triggers/playbook/{id}`, polls
  `GET …/threads/{thread_id}/status` (respecting `Retry-After`), and downloads
  `…/deliverables`. ZIP deliverables are saved to disk; `manifest.json` is parsed and the
  files are listed on the task. JSON-only responses are stored verbatim.
- **Editorial dispatch UI** — Instrument Serif display, Geist body, electric violet accent,
  paper-grain canvas. Active runs animate a violet ticker across the run row.

## Quick start (local)

```bash
npm install
npm run db:push    # creates ./data/app.db from prisma/schema.prisma
npm run db:seed    # optional: adds a sample board + placeholder playbook
npm run dev
# open http://localhost:8000
```

`.env`:

```
DATABASE_URL="file:./data/app.db"
DELIVERABLES_DIR="./data/deliverables"
```

## Wiring up a real playbook

1. Open `/playbooks` and **Register playbook**: paste your webhook host
   (e.g. `https://api.writer.com`), the playbook ID, and the webhook API key.
2. On the playbook detail page, declare each input the playbook expects (matching the IDs
   in the playbook itself).
3. Open a board → **Settings → Automations**, pick the column you want to wire, choose
   the playbook, pick auto or manual trigger, and map each declared input to a task
   field, task meta value, or a literal.
4. Drag a card into that column (auto) or click **Run playbook** in the task drawer
   (manual). Watch the run row tick from `running` → `completed`, with deliverables
   downloadable as a ZIP and the manifest files listed on the task.

## Deploying to WRITER Agent Builder v2

The repo is structured to drop straight into Agent Builder v2 once MCP is connected.

1. Build the tarball:
   ```bash
   npm run package    # produces app.tar.gz, excluding node_modules/.next/.git/data
   ```
2. In AI Studio → your agent → **Deploy → Development → Import new snapshot**, drop
   `app.tar.gz` in.
3. Set environment variables (Development env):
   - `DATABASE_URL=file:/app/data/app.db`
   - `DELIVERABLES_DIR=/app/data/deliverables`
   These are also the defaults baked into the Dockerfile.
4. Wait for the build, open the dev URL, and you're in.

The `Dockerfile` runs `prisma db push` on container start to materialise the SQLite schema
into the per-environment data volume, then starts the Next.js standalone server on
port 8000 (per the Agent Builder v2 requirements).

## Structure

```
src/
  app/
    page.tsx                 # boards list
    boards/[id]/page.tsx     # kanban board
    boards/[id]/settings/    # columns / fields / automations tabs
    playbooks/               # playbook registry + editor
    api/                     # all CRUD + run endpoints
  components/                # board view, task card, drawer, settings, automation editor
  lib/
    db.ts                    # prisma singleton
    playbook-client.ts       # trigger / poll / download (per playbook_webhooks.md)
    input-mapper.ts          # explicit field/meta/literal mapping
    run-worker.ts            # in-process polling worker
prisma/
  schema.prisma
  seed.ts
Dockerfile                   # Next.js standalone, port 8000, /app/data
```

## Out of scope (v1)

- Multi-user auth (single-user; trust boundary is the deployment).
- File-typed playbook inputs (multipart uploads from task attachments) — declared input
  types are limited to `text` / `number` / `select`.
- Real-time sync across tabs (4-second polling for active runs is plenty).
- Direct WRITER MCP integration from inside the app — Agent Builder v2 MCP is the
  channel for deploying *this* container; the app itself only talks to playbook
  webhooks.
