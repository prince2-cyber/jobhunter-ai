"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function RunAutomationButton({ label = "Run now" }: { label?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setMessage(null);
    try {
      const response = await fetch("/api/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "full" }),
      });
      const data = (await response.json()) as {
        error?: string;
        status?: string;
        stats?: { fetched: number; qualified: number; sent: number };
      };
      if (!response.ok) {
        setMessage(data.error ?? "The run failed.");
      } else if (data.status === "skipped") {
        setMessage(data.error ?? "A run for today already ran.");
      } else {
        setMessage(
          `Run ${data.status}: ${data.stats?.fetched ?? 0} fetched, ${data.stats?.qualified ?? 0} qualified, ${data.stats?.sent ?? 0} sent.`,
        );
      }
      startTransition(() => router.refresh());
    } catch {
      setMessage("Could not reach the automation endpoint.");
    } finally {
      setRunning(false);
    }
  }

  const busy = running || pending;

  return (
    <div className="flex items-center gap-2">
      {message ? <span className="hidden max-w-[320px] truncate text-xs sm:inline muted">{message}</span> : null}
      <button type="button" className="btn btn-primary" onClick={run} disabled={busy}>
        {busy ? "Running…" : label}
      </button>
    </div>
  );
}
