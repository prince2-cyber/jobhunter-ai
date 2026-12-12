import type { Profile } from "@/lib/types";

export const profile: Profile = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "prince@example.com",
  full_name: "Prince Mwanda",
  location: "Victoria Falls, Zimbabwe",
  primary_career: "Product Designer",
  additional_careers: ["UI/UX Designer", "Graphic Designer", "Junior Visual Designer", "IT Support"],
  skills: [
    "Figma",
    "Adobe Photoshop",
    "Canva",
    "CapCut",
    "AI-assisted design and productivity",
    "UI/UX design",
    "Branding and visual communication",
  ],
  experience_level: "Entry-level / Junior",
  education: "uncommon.org qualification",
  portfolio_url: null,
  portfolio_path: "public/portfolio/PORTFOLIO.pdf",
  phone: null,
  summary: null,
  links: {},
  timezone: "Africa/Harare",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const preferences = {
  role_keywords: ["Product Designer", "UI/UX Designer", "Graphic Designer", "Junior Visual Designer", "IT Support"],
  excluded_keywords: ["commission only"],
  remote_only: false,
  allow_onsite_zimbabwe: true,
  allowed_locations: ["Remote", "Worldwide", "Africa", "Zimbabwe"],
  max_experience_years: 2,
  max_job_age_days: 14,
  min_score: 70,
  excluded_companies: ["Bad Corp"],
};

export const NOW = new Date("2026-06-15T09:00:00.000Z");

export function isoDaysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 86_400_000).toISOString();
}

export const baseJob = {
  title: "Junior Product Designer",
  company: "Acme Studio",
  location: "Remote (Worldwide)",
  descriptionText:
    "We are looking for a junior product designer. You will use Figma and Canva to design marketing pages. 1+ years of experience is welcome. Remote, open worldwide.",
  publishedAt: isoDaysAgo(2),
  isRemote: true,
  employmentType: "Full-time",
  applicationMethod: "email",
  applicationEmail: "jobs@acmestudio.com",
};
