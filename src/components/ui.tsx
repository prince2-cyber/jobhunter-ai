import type { ReactNode } from "react";
import Link from "next/link";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[1.45rem] font-semibold leading-tight">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "success" | "danger" | "warning";
}) {
  const toneClass =
    tone === "success"
      ? "text-[var(--success)]"
      : tone === "danger"
        ? "text-[var(--danger)]"
        : tone === "warning"
          ? "text-[var(--warning)]"
          : "";
  return (
    <div className="surface p-4">
      <p className="text-[0.6875rem] font-medium uppercase tracking-[0.1em] faint">{label}</p>
      <p className={`metric-value mt-2 text-[1.6rem] font-semibold leading-none ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 muted">{hint}</p> : null}
    </div>
  );
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  qualified: { label: "Qualified", className: "badge-success" },
  review: { label: "Needs review", className: "badge-warning" },
  rejected: { label: "Rejected", className: "badge-danger" },
  sent: { label: "Sent", className: "badge-success" },
  queued: { label: "Queued", className: "badge" },
  action_required: { label: "Action required", className: "badge-warning" },
  failed: { label: "Failed", className: "badge-danger" },
  skipped: { label: "Skipped", className: "badge" },
  interview: { label: "Interview", className: "badge-success" },
  rejected_by_employer: { label: "Not selected", className: "badge-danger" },
  succeeded: { label: "Succeeded", className: "badge-success" },
  partial: { label: "Partial", className: "badge-warning" },
  running: { label: "Running", className: "badge-warning" },
};

export function StatusBadge({ status }: { status: string }) {
  const entry = STATUS_LABELS[status] ?? { label: status.replace(/_/g, " "), className: "badge" };
  return <span className={`badge ${entry.className}`}>{entry.label}</span>;
}

export function ScoreBadge({ score, verdict }: { score: number; verdict?: string }) {
  const color =
    verdict === "rejected" || score < 60
      ? "text-[var(--danger)]"
      : score >= 80
        ? "text-[var(--success)]"
        : "text-[var(--warning)]";
  return (
    <span className={`inline-flex items-baseline gap-0.5 font-semibold ${color}`}>
      <span className="metric-value text-sm">{score}</span>
      <span className="text-[0.6875rem] font-normal faint">/100</span>
    </span>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="surface flex flex-col items-center justify-center px-6 py-14 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1.5 max-w-md text-sm leading-6 muted">{body}</p>
      {action ? (
        <Link href={action.href} className="btn btn-secondary mt-4">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  padded = true,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  padded?: boolean;
}) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-xs muted">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function BreakdownBar({ label, points, max, detail }: { label: string; points: number; max: number; detail: string }) {
  const percent = max > 0 ? Math.round((points / max) * 100) : 0;
  return (
    <div className="py-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="text-sm">{label}</span>
        <span className="metric-value text-xs muted">
          {points}/{max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs leading-5 muted">{detail}</p>
    </div>
  );
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export function formatRelative(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return formatDate(value);
}
