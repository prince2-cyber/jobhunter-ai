import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, SectionCard } from "@/components/ui";
import { updatePreferences } from "./actions";

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data: preferences } = await supabase
    .from("job_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <div>
      <PageHeader
        eyebrow="Targeting"
        title="Job preferences"
        description="These rules decide which vacancies are rejected before an application is written."
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form action={updatePreferences} className="surface space-y-4 p-5">
          <div>
            <label className="label" htmlFor="role_keywords">
              Target roles (comma separated)
            </label>
            <textarea
              id="role_keywords"
              name="role_keywords"
              rows={2}
              className="field"
              defaultValue={(
                preferences?.role_keywords ?? [
                  "Product Designer",
                  "UI/UX Designer",
                  "Graphic Designer",
                  "Junior Visual Designer",
                  "IT Support",
                ]
              ).join(", ")}
            />
          </div>

          <div>
            <label className="label" htmlFor="allowed_locations">
              Acceptable locations
            </label>
            <input
              id="allowed_locations"
              name="allowed_locations"
              className="field"
              defaultValue={(preferences?.allowed_locations ?? ["Remote", "Worldwide", "Africa", "Zimbabwe", "Anywhere"]).join(", ")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="max_experience_years">
                Max years required
              </label>
              <input
                id="max_experience_years"
                name="max_experience_years"
                type="number"
                min={0}
                max={30}
                className="field"
                defaultValue={preferences?.max_experience_years ?? 2}
              />
            </div>
            <div>
              <label className="label" htmlFor="max_job_age_days">
                Max vacancy age (days)
              </label>
              <input
                id="max_job_age_days"
                name="max_job_age_days"
                type="number"
                min={1}
                max={90}
                className="field"
                defaultValue={preferences?.max_job_age_days ?? 14}
              />
            </div>
            <div>
              <label className="label" htmlFor="min_score">
                Minimum score
              </label>
              <input
                id="min_score"
                name="min_score"
                type="number"
                min={0}
                max={100}
                className="field"
                defaultValue={preferences?.min_score ?? 70}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="remote_only" defaultChecked={preferences?.remote_only ?? false} />
              Remote roles only
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="allow_onsite_zimbabwe"
                defaultChecked={preferences?.allow_onsite_zimbabwe ?? true}
              />
              Allow on-site roles in Zimbabwe
            </label>
          </div>

          <div>
            <label className="label" htmlFor="excluded_keywords">
              Excluded words (comma separated)
            </label>
            <input
              id="excluded_keywords"
              name="excluded_keywords"
              className="field"
              placeholder="commission only, unpaid, equity only"
              defaultValue={(preferences?.excluded_keywords ?? []).join(", ")}
            />
          </div>

          <div>
            <label className="label" htmlFor="excluded_companies">
              Excluded companies
            </label>
            <input
              id="excluded_companies"
              name="excluded_companies"
              className="field"
              defaultValue={(preferences?.excluded_companies ?? []).join(", ")}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <p className="text-xs faint">A run uses these rules immediately.</p>
            <button type="submit" className="btn btn-primary">
              Save preferences
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <SectionCard title="Automatic rejections" description="Hard rules, applied to every vacancy">
            <ul className="space-y-2 text-xs leading-5 muted">
              <li>Three or more years of experience required.</li>
              <li>US-only work authorization or US residency.</li>
              <li>Fees, deposits, paid training or payment by crypto.</li>
              <li>Vacancies older than your age limit.</li>
              <li>Senior, lead, head or manager titles.</li>
              <li>Roles outside your target list.</li>
              <li>On-site roles outside Zimbabwe.</li>
            </ul>
          </SectionCard>

          <SectionCard title="Score weights" description="Total 100 points">
            <ul className="space-y-1.5 text-xs muted">
              <li className="flex justify-between"><span>Role relevance</span><span className="metric-value">25</span></li>
              <li className="flex justify-between"><span>Skills compatibility</span><span className="metric-value">25</span></li>
              <li className="flex justify-between"><span>Experience fit</span><span className="metric-value">15</span></li>
              <li className="flex justify-between"><span>Geographic eligibility</span><span className="metric-value">15</span></li>
              <li className="flex justify-between"><span>Remote work</span><span className="metric-value">10</span></li>
              <li className="flex justify-between"><span>Education fit</span><span className="metric-value">5</span></li>
              <li className="flex justify-between"><span>Recency</span><span className="metric-value">5</span></li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
