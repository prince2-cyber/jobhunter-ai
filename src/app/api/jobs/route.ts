import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getScoredJobs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  verdict: z.enum(["qualified", "review", "rejected"]).optional(),
  source: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const entries = await getScoredJobs(supabase, user.id, {
    verdict: parsed.data.verdict,
    limit: parsed.data.limit,
  });

  const filtered = parsed.data.source
    ? entries.filter((entry) => entry.job.source === parsed.data.source)
    : entries;

  return NextResponse.json({
    count: filtered.length,
    jobs: filtered.map(({ job, score }) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      source: job.source,
      sourceUrl: job.source_url,
      publishedAt: job.published_at,
      isRemote: job.is_remote,
      salary: job.salary_text,
      applicationMethod: job.application_method,
      score: score?.score ?? null,
      verdict: score?.verdict ?? null,
      reasons: score?.reasons ?? [],
      rejectionReasons: score?.rejection_reasons ?? [],
    })),
  });
}
