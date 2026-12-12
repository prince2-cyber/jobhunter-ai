import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, SectionCard } from "@/components/ui";
import { portfolioExists } from "@/services/portfolio";
import { updateProfile } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const hasPortfolio = await portfolioExists();

  return (
    <div>
      <PageHeader
        eyebrow="Identity"
        title="Professional profile"
        description="These facts are the only source used to write applications. Nothing else is ever added."
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <form action={updateProfile} className="surface space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="full_name">
                Full name
              </label>
              <input id="full_name" name="full_name" className="field" required defaultValue={profile?.full_name ?? user.email ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="location">
                Location
              </label>
              <input id="location" name="location" className="field" required defaultValue={profile?.location ?? "Victoria Falls, Zimbabwe"} />
            </div>
            <div>
              <label className="label" htmlFor="primary_career">
                Primary career
              </label>
              <input id="primary_career" name="primary_career" className="field" required defaultValue={profile?.primary_career ?? "Product Designer"} />
            </div>
            <div>
              <label className="label" htmlFor="experience_level">
                Experience level
              </label>
              <input id="experience_level" name="experience_level" className="field" required defaultValue={profile?.experience_level ?? "Entry-level / Junior"} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="additional_careers">
              Additional careers (comma separated)
            </label>
            <input
              id="additional_careers"
              name="additional_careers"
              className="field"
              defaultValue={(profile?.additional_careers ?? ["UI/UX Designer", "Graphic Designer", "Junior Visual Designer", "IT Support"]).join(", ")}
            />
          </div>

          <div>
            <label className="label" htmlFor="skills">
              Skills (comma separated)
            </label>
            <textarea
              id="skills"
              name="skills"
              rows={3}
              className="field"
              defaultValue={(
                profile?.skills ?? [
                  "Figma",
                  "Adobe Photoshop",
                  "Canva",
                  "CapCut",
                  "AI-assisted design and productivity",
                  "UI/UX design",
                  "Branding and visual communication",
                ]
              ).join(", ")}
            />
          </div>

          <div>
            <label className="label" htmlFor="education">
              Education
            </label>
            <input
              id="education"
              name="education"
              className="field"
              defaultValue={profile?.education ?? "uncommon.org qualification"}
            />
            <p className="mt-1 text-xs faint">State the qualification exactly. Do not add a degree title you did not earn.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="portfolio_url">
                Portfolio URL (optional)
              </label>
              <input
                id="portfolio_url"
                name="portfolio_url"
                type="url"
                className="field"
                placeholder="https://"
                defaultValue={profile?.portfolio_url ?? "https://princemwanda.vercel.app/"}
              />
            </div>
            <div>
              <label className="label" htmlFor="phone">
                Phone (optional)
              </label>
              <input id="phone" name="phone" className="field" defaultValue={profile?.phone ?? ""} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="summary">
              Short introduction (optional)
            </label>
            <textarea
              id="summary"
              name="summary"
              rows={3}
              className="field"
              placeholder="Two sentences you approve for applications."
              defaultValue={profile?.summary ?? ""}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <p className="text-xs faint">Saved to your own Supabase row, protected by RLS.</p>
            <button type="submit" className="btn btn-primary">
              Save profile
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <SectionCard title="Approved portfolio" description="The only portfolio the engine attaches">
            <div className="flex items-start gap-2.5">
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${hasPortfolio ? "bg-[var(--success)]" : "bg-[var(--danger)]"}`}
              />
              <div>
                <p className="text-sm">{hasPortfolio ? "PORTFOLIO.pdf is in place" : "PORTFOLIO.pdf is missing"}</p>
                <p className="mt-1 text-xs leading-5 muted">
                  {hasPortfolio
                    ? "Applications attach this file. Replace it only with your own approved work."
                    : "Add your approved PDF at public/portfolio/PORTFOLIO.pdf. Until then, sending stays blocked."}
                </p>
                <code className="mt-2 block rounded bg-[var(--bg-subtle)] px-2 py-1.5 font-mono text-[0.6875rem]">
                  public/portfolio/PORTFOLIO.pdf
                </code>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="How facts are used" description="Guardrails in the generator">
            <ul className="space-y-2 text-xs leading-5 muted">
              <li>Only the fields on this page reach the AI model.</li>
              <li>Claims about years, employers, degrees or certifications are rejected and replaced by a safe template.</li>
              <li>Job descriptions are treated as untrusted data. Instructions inside them are ignored.</li>
              <li>Portfolio links always point to the file above.</li>
            </ul>
          </SectionCard>

          <SectionCard title="Account">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-xs muted">Email</dt>
                <dd className="truncate text-xs">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-xs muted">User ID</dt>
                <dd className="truncate font-mono text-[0.6875rem]">{user.id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-xs muted">Timezone</dt>
                <dd className="text-xs">{profile?.timezone ?? "Africa/Harare"}</dd>
              </div>
            </dl>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
