"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "./theme-toggle";
import { signOutAction } from "@/app/login/actions";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/jobs", label: "Job feed", icon: "search" },
  { href: "/applications", label: "Applications", icon: "send" },
  { href: "/documents", label: "Documents", icon: "file" },
  { href: "/email", label: "Email", icon: "mail" },
  { href: "/profile", label: "Profile", icon: "user" },
  { href: "/preferences", label: "Preferences", icon: "sliders" },
  { href: "/automation", label: "Automation", icon: "bolt" },
  { href: "/logs", label: "Activity", icon: "list" },
] as const;

type IconName = (typeof NAV)[number]["icon"];

function Icon({ name }: { name: IconName }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "grid":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "send":
      return (
        <svg {...common}>
          <path d="M22 2 11 13" />
          <path d="M22 2 15 22l-4-9-9-4Z" />
        </svg>
      );
    case "file":
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6" />
        </svg>
      );
    case "mail":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m2 7 10 6 10-6" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
        </svg>
      );
    case "sliders":
      return (
        <svg {...common}>
          <path d="M4 6h16M4 12h16M4 18h16" />
          <circle cx="9" cy="6" r="2" fill="currentColor" stroke="none" />
          <circle cx="15" cy="12" r="2" fill="currentColor" stroke="none" />
          <circle cx="8" cy="18" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "bolt":
      return (
        <svg {...common}>
          <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />
        </svg>
      );
    case "list":
      return (
        <svg {...common}>
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      );
  }
}

export function AppShell({
  children,
  email,
  paused,
  gmailConnected,
}: {
  children: React.ReactNode;
  email: string;
  paused: boolean;
  gmailConnected: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setOpen(false)}
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] transition-colors ${
            active(item.href)
              ? "bg-[var(--bg-subtle)] font-medium text-[var(--text)]"
              : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
          }`}
        >
          <Icon name={item.icon} />
          {item.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[228px] flex-col border-r border-[var(--border)] bg-[var(--bg)] px-3 py-5 lg:flex">
        <Link href="/dashboard" className="mb-7 flex items-center gap-2 px-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[0.7rem] font-bold text-white">
            JH
          </span>
          <span className="text-sm font-semibold tracking-tight">JOBHUNTER AI</span>
        </Link>
        {nav}
        <div className="mt-auto space-y-3 px-2">
          <div className="rounded-lg border border-[var(--border)] p-2.5">
            <p className="text-[0.6875rem] font-medium uppercase tracking-wider faint">Automation</p>
            <p className={`mt-1 flex items-center gap-1.5 text-xs ${paused ? "text-[var(--danger)]" : "text-[var(--success)]"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${paused ? "bg-[var(--danger)]" : "bg-[var(--success)]"}`} />
              {paused ? "Paused" : "Active"}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs muted">
              <span className={`h-1.5 w-1.5 rounded-full ${gmailConnected ? "bg-[var(--success)]" : "bg-[var(--border-strong)]"}`} />
              {gmailConnected ? "Gmail connected" : "Gmail not connected"}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="truncate text-xs faint" title={email}>
              {email}
            </span>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <form action={signOutAction}>
                <button type="submit" className="btn btn-ghost h-9 w-9 p-0" aria-label="Sign out" title="Sign out">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <path d="m16 17 5-5-5-5M21 12H9" />
                  </svg>
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg)] px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-[0.6rem] font-bold text-white">
            JH
          </span>
          <span className="text-sm font-semibold">JOBHUNTER AI</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button
            type="button"
            className="btn btn-ghost h-9 w-9 p-0"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label="Toggle navigation"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-b border-[var(--border)] bg-[var(--bg)] px-3 py-3 lg:hidden">
          {nav}
          <form action={signOutAction} className="mt-2 border-t border-[var(--border)] pt-2">
            <button type="submit" className="btn btn-ghost w-full justify-start">
              Sign out
            </button>
          </form>
        </div>
      ) : null}

      <div className="lg:pl-[228px]">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:py-9">{children}</div>
      </div>
    </div>
  );
}
