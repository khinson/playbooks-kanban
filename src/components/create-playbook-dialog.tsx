"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "./dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreatePlaybookDialog({ open, onOpenChange }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [playbookId, setPlaybookId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setName("");
    setPlaybookId("");
    setApiKey("");
    setError(null);
    setSubmitting(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/playbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, playbookId, apiKey }),
      });
      if (!res.ok) throw new Error(await res.text());
      const playbook = await res.json();
      onOpenChange(false);
      reset();
      router.push(`/playbooks/${playbook.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Register playbook"
      description="You can declare the playbook's inputs after creating it."
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-playbook-form"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? "Registering…" : "Register playbook"}
          </button>
        </>
      }
    >
      <form id="create-playbook-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label className="label">Name</label>
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
            placeholder="Ticket triage"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Playbook ID</label>
            <input
              required
              value={playbookId}
              onChange={(e) => setPlaybookId(e.target.value)}
              className="input font-mono text-[12px]"
              placeholder="pb_abc123"
            />
          </div>
          <div>
            <label className="label">API key</label>
            <input
              required
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="input font-mono text-[12px]"
              placeholder="key_…"
            />
          </div>
        </div>
        {error && (
          <div className="text-[12px] text-[var(--color-danger)]">{error}</div>
        )}
      </form>
    </Dialog>
  );
}
