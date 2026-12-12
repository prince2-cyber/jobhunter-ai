import type { RawJob } from "@/lib/types";

export interface DiscoveryContext {
  roleKeywords: string[];
  since: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export interface DiscoveryResult {
  jobs: RawJob[];
  error?: string;
  unavailable?: string;
}

export interface DiscoveryAdapter {
  id: string;
  name: string;
  docsUrl: string;
  available: boolean;
  note?: string;
  fetchJobs(context: DiscoveryContext): Promise<DiscoveryResult>;
}

export async function fetchJson<T>(
  url: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal,
  timeoutMs = 15_000,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    const response = await fetchImpl(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "JOBHUNTER-AI/1.0 (job discovery; contact: owner of this deployment)",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchText(
  url: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal,
  timeoutMs = 15_000,
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) signal.addEventListener("abort", () => controller.abort(), { once: true });
  try {
    const response = await fetchImpl(url, {
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        "User-Agent": "JOBHUNTER-AI/1.0 (job discovery; contact: owner of this deployment)",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}
