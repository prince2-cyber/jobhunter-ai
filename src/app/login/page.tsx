import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/env";
import { signInAction, signUpAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string; next?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-[400px]">
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent)] text-[0.7rem] font-bold text-white">
              JH
            </span>
            <span className="text-sm font-semibold tracking-tight">JOBHUNTER AI</span>
          </div>
          <h1 className="mt-6 text-2xl font-semibold">Sign in</h1>
          <p className="mt-1.5 text-sm muted">Your career never stops moving.</p>
        </div>

        {!configured ? (
          <div className="surface p-5 text-sm">
            <p className="font-medium">Database not connected</p>
            <p className="mt-2 leading-6 muted">
              Add your Supabase values to <code className="font-mono text-xs">.env.local</code>, then restart the
              server. See <code className="font-mono text-xs">.env.example</code> for the full list.
            </p>
            <Link href="/" className="btn btn-secondary mt-4">
              Read the setup steps
            </Link>
          </div>
        ) : (
          <>
            {params.error ? (
              <p className="mb-4 rounded-lg border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--danger)]">
                {params.error}
              </p>
            ) : null}
            {params.notice ? (
              <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm muted">
                {params.notice}
              </p>
            ) : null}

            <form action={signInAction} className="surface space-y-4 p-5">
              <input type="hidden" name="next" value={params.next ?? "/dashboard"} />
              <div>
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input id="email" name="email" type="email" required autoComplete="email" className="field" />
              </div>
              <div>
                <label className="label" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  minLength={8}
                  className="field"
                />
              </div>
              <button type="submit" className="btn btn-primary w-full">
                Sign in
              </button>
            </form>

            <details className="mt-5">
              <summary className="cursor-pointer text-sm muted">Create the owner account</summary>
              <form action={signUpAction} className="surface mt-3 space-y-3 p-5">
                <div>
                  <label className="label" htmlFor="signup-name">
                    Full name
                  </label>
                  <input id="signup-name" name="full_name" className="field" defaultValue="Prince Mwanda" />
                </div>
                <div>
                  <label className="label" htmlFor="signup-email">
                    Email
                  </label>
                  <input id="signup-email" name="email" type="email" required className="field" />
                </div>
                <div>
                  <label className="label" htmlFor="signup-password">
                    Password
                  </label>
                  <input
                    id="signup-password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    className="field"
                  />
                </div>
                <button type="submit" className="btn btn-secondary w-full">
                  Create account
                </button>
                <p className="text-xs faint">
                  The profile, preferences and automation settings are created automatically after sign-up.
                </p>
              </form>
            </details>
          </>
        )}
      </div>
    </main>
  );
}
