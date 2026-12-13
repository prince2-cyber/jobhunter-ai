import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { clearHealthCache } from "@/lib/health-report";

const SECRET = "test-cron-secret";

/** Minimal NextRequest stand-in: the route only reads the headers. */
function makeRequest(headers: Record<string, string> = {}) {
  return { headers: new Headers(headers) } as Parameters<typeof GET>[0];
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("/api/health", () => {
  beforeEach(() => {
    clearHealthCache();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://jobhunter.example.com");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key-at-least-20-chars-long");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-at-least-20-chars");
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("OPENAI_API_KEY", "");
    // No network: Supabase and the portfolio URL both answer 200.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 200 })),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns only ok when no token is sent", async () => {
    const response = await GET(makeRequest());
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(body).not.toHaveProperty("env");
    expect(body).not.toHaveProperty("checks");
  });

  it("returns only ok when the token is wrong", async () => {
    const response = await GET(makeRequest({ authorization: "Bearer wrong-secret" }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
    expect(JSON.stringify(body)).not.toContain("SUPABASE");
  });

  it("returns env and checks when the token is right", async () => {
    const response = await GET(makeRequest({ authorization: `Bearer ${SECRET}` }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.env).toMatchObject({
      required: {
        NEXT_PUBLIC_APP_URL: true,
        NEXT_PUBLIC_SUPABASE_URL: true,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: true,
        SUPABASE_SERVICE_ROLE_KEY: true,
        CRON_SECRET: true,
      },
      optional: { OPENAI_API_KEY: false },
      missingRequired: [],
    });
    expect(body.checks).toMatchObject({
      supabase: { ok: true, detail: "HTTP 200" },
      portfolioFile: { ok: true },
    });
    expect(body.checkedAt).toEqual(expect.any(String));
  });

  it("reuses one run of the checks for public callers", async () => {
    await GET(makeRequest());
    await GET(makeRequest());

    // Supabase and the portfolio URL are each called once, not twice.
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
  });

  it("marks the verdict as cached on a second authorized call", async () => {
    const first = await readJson(await GET(makeRequest({ authorization: `Bearer ${SECRET}` })));
    const second = await readJson(await GET(makeRequest({ authorization: `Bearer ${SECRET}` })));

    expect(first.fromCache).toBe(false);
    expect(second.fromCache).toBe(true);
    expect(second.checkedAt).toBe(first.checkedAt);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
  });

  it("lets a failing verdict expire in a few seconds", async () => {
    vi.useFakeTimers();
    try {
      vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
      const auth = { authorization: `Bearer ${SECRET}` };

      const first = await readJson(await GET(makeRequest(auth)));
      expect(first.fromCache).toBe(false);
      expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);

      // A moment later the failure is still reused.
      expect((await readJson(await GET(makeRequest(auth)))).fromCache).toBe(true);
      expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);

      // After five seconds the checks run again.
      await vi.advanceTimersByTimeAsync(6000);
      expect((await readJson(await GET(makeRequest(auth)))).fromCache).toBe(false);
      expect(vi.mocked(fetch)).toHaveBeenCalledTimes(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports ok false and 503 when a required variable is missing", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    const anonymous = await GET(makeRequest());
    expect(anonymous.status).toBe(503);
    expect(anonymous.headers.get("cache-control")).toBe("no-store");
    expect(await readJson(anonymous)).toEqual({ ok: false });

    const authorized = await GET(makeRequest({ authorization: `Bearer ${SECRET}` }));
    expect(authorized.status).toBe(503);
    expect((await readJson(authorized)).env).toMatchObject({
      missingRequired: ["SUPABASE_SERVICE_ROLE_KEY"],
    });
  });
});
