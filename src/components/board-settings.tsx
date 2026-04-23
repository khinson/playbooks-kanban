"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus } from "lucide-react";
import type {
  Board,
  Column,
  ColumnPlaybook,
  FieldDefinition,
  Playbook,
} from "@prisma/client";
import Link from "next/link";
import { AutomationEditor } from "./automation-editor";
import { safeParse, cn } from "@/lib/utils";
import type { FieldType } from "@/lib/types";

type Tab = "columns" | "fields" | "automations";

interface Props {
  board: Board & {
    columns: (Column & {
      columnPlaybook: (ColumnPlaybook & { playbook: Playbook }) | null;
    })[];
    fields: FieldDefinition[];
  };
  playbooks: Playbook[];
}

export function BoardSettings({ board, playbooks }: Props) {
  const [tab, setTab] = useState<Tab>("columns");

  return (
    <div>
      <div className="flex items-center gap-1 mb-6 border-b border-[var(--color-border)]">
        {(
          [
            ["columns", "Columns"],
            ["fields", "Fields"],
            ["automations", "Automations"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "px-3 py-2 text-[13px] -mb-[1px] border-b-2 transition",
              tab === id
                ? "border-[var(--color-violet)] text-[var(--color-fg)] font-medium"
                : "border-transparent text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "columns" && <ColumnsTab board={board} />}
      {tab === "fields" && <FieldsTab board={board} />}
      {tab === "automations" && <AutomationsTab board={board} playbooks={playbooks} />}
    </div>
  );
}

function ColumnsTab({ board }: { board: Props["board"] }) {
  const router = useRouter();
  const [name, setName] = useState("");

  async function add() {
    if (!name.trim()) return;
    await fetch(`/api/boards/${board.id}/columns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setName("");
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this column and all tasks in it?")) return;
    await fetch(`/api/columns/${id}`, { method: "DELETE" });
    router.refresh();
  }

  async function rename(id: string, newName: string) {
    await fetch(`/api/columns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    router.refresh();
  }

  async function setWip(id: string, raw: string) {
    const n = raw === "" ? null : Number(raw);
    if (n !== null && (!Number.isFinite(n) || n <= 0)) return;
    await fetch(`/api/columns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wipLimit: n }),
    });
    router.refresh();
  }

  return (
    <div className="max-w-2xl">
      <div className="card overflow-hidden">
        {board.columns.map((c, idx) => (
          <div
            key={c.id}
            className={cn(
              "flex items-center gap-2 p-3",
              idx > 0 && "border-t border-[var(--color-border)]",
            )}
          >
            <input
              defaultValue={c.name}
              onBlur={(e) =>
                e.target.value !== c.name && rename(c.id, e.target.value)
              }
              className="input flex-1"
            />
            <input
              type="number"
              defaultValue={c.wipLimit ?? ""}
              onBlur={(e) => setWip(c.id, e.target.value)}
              placeholder="WIP"
              className="input w-20 text-center"
              title="WIP limit"
            />
            <button onClick={() => remove(c.id)} className="btn btn-ghost btn-sm">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="New column name"
          className="input flex-1"
        />
        <button onClick={add} className="btn btn-primary">
          <Plus size={13} /> Add column
        </button>
      </div>
    </div>
  );
}

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "longtext", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "select", label: "Select" },
  { value: "multiselect", label: "Multi-select" },
  { value: "date", label: "Date" },
  { value: "url", label: "URL" },
  { value: "file", label: "File" },
];

function FieldsTab({ board }: { board: Props["board"] }) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [type, setType] = useState<FieldType>("text");
  const [choices, setChoices] = useState("");

  async function add() {
    if (!label.trim()) return;
    const choiceArr =
      type === "select" || type === "multiselect"
        ? choices.split(",").map((c) => c.trim()).filter(Boolean)
        : undefined;
    await fetch(`/api/boards/${board.id}/fields`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, type, choices: choiceArr }),
    });
    setLabel("");
    setChoices("");
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Delete this field? Existing values will be hidden.")) return;
    await fetch(`/api/fields/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="grid grid-cols-12 gap-6 max-w-5xl">
      <div className="col-span-7">
        <div className="card overflow-hidden">
          {board.fields.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[var(--color-fg-muted)]">
              No custom fields.
            </div>
          ) : (
            board.fields.map((f, idx) => {
              const opts = safeParse<{ choices?: string[] }>(f.optionsJson, {});
              return (
                <div
                  key={f.id}
                  className={cn(
                    "flex items-center gap-2 p-3",
                    idx > 0 && "border-t border-[var(--color-border)]",
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-medium truncate">{f.label}</div>
                    <div className="text-[12px] text-[var(--color-fg-muted)] truncate">
                      <span className="chip mr-1.5">{f.type}</span>
                      <span className="font-mono">{f.key}</span>
                      {opts.choices && opts.choices.length > 0 && (
                        <span> · {opts.choices.join(", ")}</span>
                      )}
                    </div>
                  </div>
                  <button onClick={() => remove(f.id)} className="btn btn-ghost btn-sm">
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
      <div className="col-span-5">
        <div className="card p-4">
          <div className="text-[13px] font-semibold mb-3">New field</div>
          <div className="flex flex-col gap-3">
            <div>
              <label className="label">Label</label>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="input"
                placeholder="Effort"
              />
            </div>
            <div>
              <label className="label">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as FieldType)}
                className="select"
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            {(type === "select" || type === "multiselect") && (
              <div>
                <label className="label">Choices</label>
                <input
                  value={choices}
                  onChange={(e) => setChoices(e.target.value)}
                  className="input"
                  placeholder="Low, Medium, High"
                />
                <p className="hint">Comma separated.</p>
              </div>
            )}
            <button onClick={add} className="btn btn-primary mt-1 self-start">
              <Plus size={13} /> Add field
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AutomationsTab({
  board,
  playbooks,
}: {
  board: Props["board"];
  playbooks: Playbook[];
}) {
  if (playbooks.length === 0) {
    return (
      <div className="card p-8 max-w-md">
        <h3 className="text-[14px] font-semibold mb-1">No playbooks registered</h3>
        <p className="text-[13px] text-[var(--color-fg-muted)] mb-4">
          Register a playbook before wiring it to a column.
        </p>
        <Link href="/playbooks" className="btn btn-primary">
          Open Playbooks
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 max-w-3xl">
      {board.columns.map((column) => (
        <AutomationEditor
          key={column.id}
          column={column}
          fields={board.fields}
          playbooks={playbooks}
        />
      ))}
    </div>
  );
}
