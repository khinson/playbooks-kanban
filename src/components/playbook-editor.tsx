"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Plus } from "lucide-react";
import type { Playbook } from "@prisma/client";
import { safeParse } from "@/lib/utils";
import type { DeclaredInput, DeclaredInputType } from "@/lib/types";

interface Props {
  playbook: Playbook;
}

const TYPES: { value: DeclaredInputType; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "select", label: "Select" },
  { value: "file", label: "File" },
];

function normalizeLegacy(inputs: DeclaredInput[]): DeclaredInput[] {
  return inputs.map((i) =>
    (i.type as string) === "number" ? { ...i, type: "text" } : i,
  );
}

export function PlaybookEditor({ playbook }: Props) {
  const router = useRouter();
  const [name, setName] = useState(playbook.name);
  const [description, setDescription] = useState(playbook.description ?? "");
  const [playbookId, setPlaybookId] = useState(playbook.playbookId);
  const [apiKey, setApiKey] = useState("");
  const [inputs, setInputs] = useState<DeclaredInput[]>(() =>
    normalizeLegacy(safeParse<DeclaredInput[]>(playbook.declaredInputsJson, [])),
  );
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  function updateInput(idx: number, patch: Partial<DeclaredInput>) {
    setInputs((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  }

  function addInput() {
    setInputs((prev) => [
      ...prev,
      { id: `input_${prev.length + 1}`, label: "", type: "text" },
    ]);
  }

  function removeInput(idx: number) {
    setInputs((prev) => prev.filter((_, i) => i !== idx));
  }

  async function save() {
    setSaving(true);
    const body: Record<string, unknown> = {
      name,
      description: description || null,
      playbookId,
      declaredInputs: inputs,
    };
    if (apiKey) body.apiKey = apiKey;
    await fetch(`/api/playbooks/${playbook.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setSavedAt(new Date());
    setApiKey("");
    router.refresh();
  }

  async function destroy() {
    if (
      !confirm(
        "Delete this playbook? It will be removed from all column assignments.",
      )
    )
      return;
    await fetch(`/api/playbooks/${playbook.id}`, { method: "DELETE" });
    router.push("/playbooks");
  }

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-5">
        <div className="card p-5 flex flex-col gap-4">
          <h2 className="text-[14px] font-semibold">Connection</h2>
          <div>
            <label className="label">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="textarea"
            />
          </div>
          <div>
            <label className="label">Playbook ID</label>
            <input
              value={playbookId}
              onChange={(e) => setPlaybookId(e.target.value)}
              className="input font-mono text-[12px]"
            />
          </div>
          <div>
            <label className="label">API key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="input font-mono text-[12px]"
              placeholder="••••••••••••••••••••••••"
            />
            <p className="hint">Type a new key to replace the current one.</p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button onClick={save} disabled={saving} className="btn btn-primary">
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button onClick={destroy} className="btn btn-danger btn-sm">
              <Trash2 size={12} /> Delete
            </button>
            {savedAt && (
              <span className="text-[11px] text-[var(--color-fg-muted)] ml-auto">
                Saved {savedAt.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="col-span-7">
        <div className="card p-5">
          <div className="flex items-start justify-between mb-4 gap-4">
            <div>
              <h2 className="text-[14px] font-semibold">Declared inputs</h2>
              <p className="text-[12.5px] text-[var(--color-fg-muted)] mt-0.5 max-w-md">
                Match the input IDs your playbook expects. Columns wired to this
                playbook map task data into them.
              </p>
            </div>
            <button onClick={addInput} className="btn btn-secondary btn-sm">
              <Plus size={12} /> Add input
            </button>
          </div>
          {inputs.length === 0 ? (
            <p className="text-[13px] text-[var(--color-fg-muted)] px-3 py-6 text-center border border-dashed border-[var(--color-border)] rounded-[6px]">
              No inputs declared yet.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {inputs.map((input, idx) => (
                <div key={idx} className="border border-[var(--color-border)] rounded-[6px] p-3">
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-4">
                      <label className="label">ID</label>
                      <input
                        value={input.id}
                        onChange={(e) => updateInput(idx, { id: e.target.value })}
                        className="input font-mono text-[12px]"
                      />
                    </div>
                    <div className="col-span-5">
                      <label className="label">Label</label>
                      <input
                        value={input.label}
                        onChange={(e) => updateInput(idx, { label: e.target.value })}
                        className="input"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="label">Type</label>
                      <select
                        value={input.type}
                        onChange={(e) =>
                          updateInput(idx, {
                            type: e.target.value as DeclaredInputType,
                          })
                        }
                        className="select"
                      >
                        {TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-1 flex items-end justify-end">
                      <button
                        onClick={() => removeInput(idx)}
                        className="btn btn-ghost btn-sm"
                        title="Remove"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="col-span-12 flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-[12px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={input.required ?? false}
                          onChange={(e) =>
                            updateInput(idx, { required: e.target.checked })
                          }
                          className="accent-[var(--color-violet)]"
                        />
                        Required
                      </label>
                    </div>
                    {input.type === "select" && (
                      <div className="col-span-12">
                        <label className="label">Options</label>
                        <input
                          value={(input.options ?? []).join(", ")}
                          onChange={(e) =>
                            updateInput(idx, {
                              options: e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="input"
                          placeholder="A, B, C"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
