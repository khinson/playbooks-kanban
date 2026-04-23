"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Hand } from "lucide-react";
import type {
  Column,
  ColumnPlaybook,
  FieldDefinition,
  Playbook,
} from "@prisma/client";
import { cn, safeParse } from "@/lib/utils";
import type {
  DeclaredInput,
  InputMapping,
  MappingEntry,
  MappingKind,
  TaskMetaKey,
} from "@/lib/types";

interface Props {
  column: Column & {
    columnPlaybook: (ColumnPlaybook & { playbook: Playbook }) | null;
  };
  fields: FieldDefinition[];
  playbooks: Playbook[];
}

const META_KEYS: { value: TaskMetaKey; label: string }[] = [
  { value: "title", label: "Task title" },
  { value: "description", label: "Task description" },
  { value: "code", label: "Task code" },
  { value: "id", label: "Task ID" },
  { value: "columnName", label: "Column name" },
  { value: "boardName", label: "Board name" },
];

export function AutomationEditor({ column, fields, playbooks }: Props) {
  const router = useRouter();
  const existing = column.columnPlaybook;

  const [enabled, setEnabled] = useState(!!existing);
  const [playbookId, setPlaybookId] = useState(
    existing?.playbookId ?? playbooks[0]?.id ?? "",
  );
  const [autoTrigger, setAutoTrigger] = useState(existing?.autoTrigger ?? true);
  const [mapping, setMapping] = useState<InputMapping>(() =>
    safeParse<InputMapping>(existing?.inputMappingJson, {}),
  );
  const [saving, setSaving] = useState(false);

  const playbook = playbooks.find((p) => p.id === playbookId);
  const declared = useMemo(
    () => safeParse<DeclaredInput[]>(playbook?.declaredInputsJson, []),
    [playbook],
  );

  function setEntry(inputId: string, entry: MappingEntry) {
    setMapping((prev) => ({ ...prev, [inputId]: entry }));
  }

  async function save() {
    setSaving(true);
    if (enabled) {
      await fetch(`/api/columns/${column.id}/playbook`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playbookId, autoTrigger, inputMapping: mapping }),
      });
    } else if (existing) {
      await fetch(`/api/columns/${column.id}/playbook`, { method: "DELETE" });
    }
    setSaving(false);
    router.refresh();
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[14px] font-semibold truncate">{column.name}</span>
          {existing && (
            <span className="chip chip-violet">
              {existing.autoTrigger ? <Sparkles size={10} /> : <Hand size={10} />}
              {existing.autoTrigger ? "auto" : "manual"}
            </span>
          )}
        </div>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer select-none">
          <span className="text-[var(--color-fg-muted)]">Playbook</span>
          <span
            className={cn(
              "relative inline-flex w-9 h-5 rounded-full transition",
              enabled ? "bg-[var(--color-violet)]" : "bg-[var(--color-border-strong)]",
            )}
            onClick={() => setEnabled(!enabled)}
          >
            <span
              className={cn(
                "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all",
                enabled ? "left-[18px]" : "left-0.5",
              )}
            />
          </span>
        </label>
      </div>
      {enabled && (
        <div className="px-4 py-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Playbook</label>
              <select
                value={playbookId}
                onChange={(e) => setPlaybookId(e.target.value)}
                className="select"
              >
                {playbooks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Trigger mode</label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[6px] bg-[var(--color-surface-sunk)] border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setAutoTrigger(true)}
                  className={cn(
                    "h-7 text-[12px] font-medium rounded-[4px] transition",
                    autoTrigger
                      ? "bg-[var(--color-surface)] text-[var(--color-fg)] shadow-sm"
                      : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]",
                  )}
                >
                  <Sparkles size={11} className="inline mr-1" /> Auto
                </button>
                <button
                  type="button"
                  onClick={() => setAutoTrigger(false)}
                  className={cn(
                    "h-7 text-[12px] font-medium rounded-[4px] transition",
                    !autoTrigger
                      ? "bg-[var(--color-surface)] text-[var(--color-fg)] shadow-sm"
                      : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]",
                  )}
                >
                  <Hand size={11} className="inline mr-1" /> Manual
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="label">Input mapping</label>
            {declared.length === 0 ? (
              <p className="hint">
                This playbook has no declared inputs yet. Add some on its detail page.
              </p>
            ) : (
              <div className="card overflow-hidden">
                {declared.map((decl, idx) => (
                  <div
                    key={decl.id}
                    className={cn(
                      "p-3",
                      idx > 0 && "border-t border-[var(--color-border)]",
                    )}
                  >
                    <MappingRow
                      declared={decl}
                      fields={fields}
                      entry={mapping[decl.id]}
                      onChange={(entry) => setEntry(decl.id, entry)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button onClick={save} disabled={saving} className="btn btn-primary">
              {saving ? "Saving…" : "Save automation"}
            </button>
          </div>
        </div>
      )}
      {!enabled && existing && (
        <div className="px-4 py-3 border-t border-[var(--color-border)]">
          <button onClick={save} className="btn btn-danger btn-sm">
            Remove automation
          </button>
        </div>
      )}
    </div>
  );
}

function MappingRow({
  declared,
  fields,
  entry,
  onChange,
}: {
  declared: DeclaredInput;
  fields: FieldDefinition[];
  entry?: MappingEntry;
  onChange: (entry: MappingEntry) => void;
}) {
  const kind = (entry?.kind ?? "unset") as MappingKind;
  const isFile = declared.type === "file";
  const eligibleFields = isFile ? fields.filter((f) => f.type === "file") : fields;

  return (
    <div className="grid grid-cols-12 gap-3 items-start">
      <div className="col-span-4">
        <div className="text-[13px] font-medium truncate">
          {declared.label}
          {declared.required && (
            <span className="text-[var(--color-violet-active)] ml-0.5">*</span>
          )}
        </div>
        <div className="text-[11px] font-mono text-[var(--color-fg-muted)] truncate">
          {declared.id} · {declared.type}
        </div>
      </div>
      <div className="col-span-3">
        <select
          value={kind}
          onChange={(e) => onChange({ kind: e.target.value as MappingKind })}
          className="select"
        >
          <option value="unset">— skip —</option>
          <option value="field">Task field</option>
          {!isFile && <option value="taskMeta">Task meta</option>}
          {!isFile && <option value="literal">Literal</option>}
        </select>
      </div>
      <div className="col-span-5">
        {kind === "field" && (
          <select
            value={entry?.fieldKey ?? ""}
            onChange={(e) => onChange({ kind: "field", fieldKey: e.target.value })}
            className="select"
          >
            <option value="">
              {isFile ? "Select file field…" : "Select field…"}
            </option>
            {eligibleFields.map((f) => (
              <option key={f.id} value={f.key}>
                {f.label}
              </option>
            ))}
            {isFile && eligibleFields.length === 0 && (
              <option value="" disabled>
                No file fields on this board
              </option>
            )}
          </select>
        )}
        {kind === "taskMeta" && (
          <select
            value={entry?.metaKey ?? ""}
            onChange={(e) =>
              onChange({ kind: "taskMeta", metaKey: e.target.value as TaskMetaKey })
            }
            className="select"
          >
            <option value="">Select…</option>
            {META_KEYS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        )}
        {kind === "literal" && (
          <input
            value={entry?.literal ?? ""}
            onChange={(e) => onChange({ kind: "literal", literal: e.target.value })}
            className="input"
            placeholder="Constant value"
          />
        )}
      </div>
    </div>
  );
}
