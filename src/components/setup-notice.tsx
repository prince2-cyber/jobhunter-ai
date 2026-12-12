import Link from "next/link";

const STEPS = [
  {
    title: "1. Create a Supabase project",
    body: "Open supabase.com, create a project, then copy the Project URL and the anon key from Settings → API.",
  },
  {
    title: "2. Run the schema",
    body: "Open the SQL editor and run supabase/migrations/0001_init.sql. It creates every table, index and RLS policy.",
  },
  {
    title: "3. Add your environment file",
    body: "Copy .env.example to .env.local and fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.",
  },
  {
    title: "4. Restart the dev server",
    body: "Stop the server, run npm run dev again, then create your account at /login.",
  },
];

export function SetupNotice() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">JOBHUNTER AI</p>
      <h1 className="mt-3 text-3xl font-semibold">Setup required</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 muted">
        The app is running, but it is not connected to a database yet. Complete these four steps to start the
        autonomous job search.
      </p>

      <ol className="mt-8 space-y-3">
        {STEPS.map((step) => (
          <li key={step.title} className="surface p-4">
            <p className="text-sm font-semibold">{step.title}</p>
            <p className="mt-1 text-sm leading-6 muted">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex items-center gap-3">
        <Link href="/login" className="btn btn-primary">
          Go to sign in
        </Link>
        <span className="text-xs faint">The login page also explains each value.</span>
      </div>
    </main>
  );
}
