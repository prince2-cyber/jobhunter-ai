"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function GmailTestButton({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/gmail/test", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; error?: string; messageId?: string };
      setMessage(response.ok ? `Test message sent (${data.messageId}).` : (data.error ?? "Test failed."));
      router.refresh();
    } catch {
      setMessage("Could not reach the email endpoint.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-secondary" onClick={sendTest} disabled={disabled || busy}>
        {busy ? "Sending…" : "Send test email"}
      </button>
      {message ? <p className="mt-2 text-xs muted">{message}</p> : null}
    </div>
  );
}

export function DisconnectButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function disconnect() {
    if (!window.confirm("Disconnect Gmail? Automatic sending stops until you reconnect.")) return;
    setBusy(true);
    try {
      await fetch("/api/gmail/disconnect", { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn btn-danger" onClick={disconnect} disabled={busy}>
      {busy ? "Disconnecting…" : "Disconnect"}
    </button>
  );
}
