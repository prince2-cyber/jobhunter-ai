import { isDisposableEmail, isFreeEmailDomain } from "./text";

export interface EvaluableJob {
  title: string;
  company: string;
  location: string;
  descriptionText: string;
  publishedAt: string | null;
  isRemote: boolean;
  employmentType: string | null;
  applicationMethod: string;
  applicationEmail: string | null;
}

export interface EvaluableProfile {
  primary_career: string;
  additional_careers: string[];
  skills: string[];
  experience_level: string;
  location: string;
}

export interface EvaluablePreferences {
  role_keywords: string[];
  excluded_keywords: string[];
  remote_only: boolean;
  allow_onsite_zimbabwe: boolean;
  allowed_locations: string[];
  max_experience_years: number;
  max_job_age_days: number;
  min_score: number;
  excluded_companies: string[];
}

export interface EligibilityResult {
  eligible: boolean;
  rejectionReasons: string[];
  notes: string[];
  requiredExperienceYears: number | null;
  ageDays: number | null;
  roleMatched: string | null;
}

const SENIOR_TITLE_WORDS = [
  "senior",
  "sr.",
  "sr ",
  "lead",
  "principal",
  "staff",
  "head of",
  "director",
  "vp ",
  "chief",
  "manager",
  "architect",
  "mid-level",
  "mid level",
  "experienced",
  "seasoned",
  "expert",
];

const US_ONLY_PATTERNS = [
  /\b(us|u\.s\.|united states)[- ]only\b/i,
  /\bcurrently based in the (us|u\.s\.|united states)\b/i,
  /\b(based|located|residing|resident) in the (us|u\.s\.|united states)\b/i,
  /\bmust be (located|based|residing|resident) in the (us|u\.s\.|united states)\b/i,
  /\bmust be authorized to work in the (us|u\.s\.|united states)\b/i,
  /\bauthorized to work in the (us|u\.s\.)\b/i,
  /\bus (work )?authorization (is )?required\b/i,
  /\bonly (us|u\.s\.) (citizens|residents|based)\b/i,
  /\bw2\b.{0,20}\bonly\b/i,
  /\bno (visa )?sponsorship\b.{0,40}\b(us|u\.s\.)\b/i,
];

const PAID_SCHEME_PATTERNS = [
  /application fee/i,
  /pay (a|an|the)? ?(registration|processing|application|training|onboarding) fee/i,
  /registration fee/i,
  /security deposit/i,
  /pay to apply/i,
  /purchase (a|the) (starter|training|equipment) (kit|package)/i,
  /send (money|payment|funds) (via|through|to) (whatsapp|telegram|western union|mobile money)/i,
];

const SUSPICIOUS_PATTERNS = [
  /no (experience|interview) (needed|required).{0,40}(fee|payment|deposit)/i,
  /contact (us |us on )?(whatsapp|telegram) (only|immediately)/i,
  /work from home.{0,30}(earn|make) \$?\d{3,}.{0,10}(daily|per day)/i,
  /(western union|moneygram|bitcoin|crypto wallet).{0,30}(payment|fee|deposit)/i,
];

const DEGREE_REQUIRED = /\b(bachelor'?s?|bsc|ba degree|bs degree|master'?s?|msc|phd|doctorate)\b/i;

const SKILL_ALIASES: Record<string, string[]> = {
  figma: ["figma"],
  "adobe photoshop": ["photoshop", "adobe photoshop"],
  canva: ["canva"],
  capcut: ["capcut", "cap cut"],
  "ai-assisted design and productivity": ["ai-assisted", "ai tools", "midjourney", "chatgpt", "generative ai", "ai design"],
  "ui/ux design": ["ui/ux", "ui ux", "user experience", "user interface", "wireframe", "prototyp"],
  "branding and visual communication": ["branding", "brand identity", "visual identity", "visual communication", "logo"],
};

export function parseRequiredExperienceYears(text: string): number | null {
  const haystack = text.toLowerCase();

  // Specific patterns first: ranges and explicit minimums.
  const specificPatterns = [
    /(\d{1,2})\s*(?:-|–|to)\s*\d{1,2}\s*years?/g,
    /(?:minimum|min\.?|at least)\s*(?:of\s*)?(\d{1,2})\s*years?/g,
    /(\d{1,2})\s*\+\s*years?/g,
  ];

  const collected: number[] = [];
  for (const pattern of specificPatterns) {
    for (const match of haystack.matchAll(pattern)) {
      const value = Number.parseInt(match[1] ?? "", 10);
      if (!Number.isNaN(value) && value >= 0 && value <= 40) collected.push(value);
    }
  }
  if (collected.length > 0) {
    return Math.max(...collected);
  }

  // Fallback: a plain "N years of experience" statement.
  const fallback = /(\d{1,2})\s*years?(?:\s+of)?\s+(?:professional|relevant|proven|hands-on)?\s*experience/g;
  let max: number | null = null;
  for (const match of haystack.matchAll(fallback)) {
    const value = Number.parseInt(match[1] ?? "", 10);
    if (!Number.isNaN(value) && value >= 0 && value <= 40) {
      max = max === null ? value : Math.max(max, value);
    }
  }
  return max;
}

export function isSeniorTitle(title: string): boolean {
  const lower = ` ${title.toLowerCase()} `;
  return SENIOR_TITLE_WORDS.some((word) => lower.includes(word));
}

function matchesLocation(text: string, needles: string[]): boolean {
  const lower = text.toLowerCase();
  return needles.some((needle) => needle && lower.includes(needle.toLowerCase()));
}

interface CareerEntry {
  original: string;
  lower: string;
}

function roleMatch(job: EvaluableJob, careers: string[]): { matched: string | null; strength: "title" | "description" | null } {
  const title = job.title.toLowerCase();
  const description = job.descriptionText.toLowerCase();
  const entries: CareerEntry[] = careers
    .map((career) => ({ original: career.trim(), lower: career.toLowerCase().trim() }))
    .filter((entry) => entry.lower.length > 2)
    .sort((a, b) => b.lower.length - a.lower.length);

  for (const entry of entries) {
    if (title.includes(entry.lower)) return { matched: entry.original, strength: "title" };
  }
  for (const entry of entries) {
    const stem = entry.lower.replace(/er$/, "").replace(/\//g, " ");
    const variants = [stem, entry.lower.replace(/\//g, " "), entry.lower.replace(/\//g, "")];
    if (variants.some((variant) => variant.length > 3 && title.includes(variant))) {
      return { matched: entry.original, strength: "title" };
    }
  }
  for (const entry of entries) {
    const stem = entry.lower.replace(/er$/, "").replace(/\//g, " ");
    if (description.includes(entry.lower) || (stem.length > 4 && description.includes(stem))) {
      return { matched: entry.original, strength: "description" };
    }
  }
  return { matched: null, strength: null };
}

export function evaluateEligibility(
  job: EvaluableJob,
  profile: EvaluableProfile,
  preferences: EvaluablePreferences,
  now: Date = new Date(),
): EligibilityResult {
  const rejectionReasons: string[] = [];
  const notes: string[] = [];

  const careers = [profile.primary_career, ...profile.additional_careers].filter(Boolean);
  const effectiveCareers = preferences.role_keywords.length > 0 ? preferences.role_keywords : careers;
  const role = roleMatch(job, effectiveCareers);

  if (!role.matched) {
    rejectionReasons.push("Role is outside the configured career preferences.");
  }
  if (preferences.excluded_keywords.some((word) => word && `${job.title} ${job.descriptionText}`.toLowerCase().includes(word.toLowerCase()))) {
    rejectionReasons.push("Job mentions an excluded keyword from your preferences.");
  }

  const companyLower = job.company.toLowerCase();
  if (preferences.excluded_companies.some((name) => name && companyLower.includes(name.toLowerCase()))) {
    rejectionReasons.push("Company is on your exclusion list.");
  }

  const requiredExperienceYears = parseRequiredExperienceYears(`${job.title}\n${job.descriptionText}`);
  const limit = Math.max(0, preferences.max_experience_years);
  if (isSeniorTitle(job.title)) {
    rejectionReasons.push(`Seniority in the title (${job.title.trim()}) is above the entry/junior level.`);
  }
  if (/\b(as a senior|senior (product|ux|ui|graphic|visual|service|interaction) designer|senior designer|lead (product|ux|ui|graphic|visual|service|interaction) designer|principal (product|ux|ui|graphic|visual|service|interaction) designer|staff (product|ux|ui|graphic|visual|service|interaction) designer)\b/i.test(job.descriptionText)) {
    rejectionReasons.push("Seniority in the description is above the entry/junior level.");
  }
  if (requiredExperienceYears !== null && requiredExperienceYears > limit) {
    rejectionReasons.push(
      `Requires ${requiredExperienceYears}+ years of experience. Your limit is ${limit} years (entry-level).`,
    );
  }

  if (US_ONLY_PATTERNS.some((pattern) => pattern.test(job.descriptionText) || pattern.test(job.title))) {
    rejectionReasons.push("Requires US work authorization or US residency, which the applicant does not hold.");
  }

  const locationText = `${job.location}`;
  const remoteWorldwide = /\b(anywhere|worldwide|global)\b/i.test(locationText);
  const africaFriendly = matchesLocation(`${locationText} ${job.descriptionText}`, [
    "africa",
    "zimbabwe",
    "south africa",
    "emea",
    "anywhere",
    "worldwide",
  ]);
  const onsiteZimbabwe = !job.isRemote && /zimbabwe/i.test(locationText);

  if (job.isRemote) {
    const unspecifiedRegion = !job.location || /^remote$/i.test(job.location.trim());
    if (unspecifiedRegion) {
      notes.push("Remote region is not specified. Confirm it is open to your location before applying.");
    } else if (!remoteWorldwide && !africaFriendly) {
      rejectionReasons.push(
        `Remote role is limited to a region you are not in (${job.location || "unspecified region"}).`,
      );
    }
  } else if (onsiteZimbabwe) {
    if (!preferences.allow_onsite_zimbabwe) {
      rejectionReasons.push("On-site job in Zimbabwe, but on-site work is disabled in your preferences.");
    }
  } else if (preferences.remote_only) {
    rejectionReasons.push("This is not a remote role and your preferences allow remote work only.");
  } else {
    rejectionReasons.push(`On-site role outside Zimbabwe (${job.location || "location unknown"}).`);
  }

  let ageDays: number | null = null;
  if (job.publishedAt) {
    const published = new Date(job.publishedAt);
    if (!Number.isNaN(published.getTime())) {
      ageDays = Math.floor((now.getTime() - published.getTime()) / 86_400_000);
      if (ageDays > preferences.max_job_age_days) {
        rejectionReasons.push(
          `Published ${ageDays} days ago. Your limit is ${preferences.max_job_age_days} days.`,
        );
      }
    }
  } else {
    notes.push("No publication date. Treated as current, but verify before applying.");
  }

  const fullText = `${job.title}\n${job.descriptionText}`;
  if (PAID_SCHEME_PATTERNS.some((pattern) => pattern.test(fullText))) {
    rejectionReasons.push("Mentions a fee, deposit or payment. Paid application schemes are rejected.");
  }
  if (SUSPICIOUS_PATTERNS.some((pattern) => pattern.test(fullText))) {
    rejectionReasons.push("Contains recruitment-scam signals (fee, crypto payment or WhatsApp-only contact).");
  }
  if (job.applicationEmail) {
    if (isDisposableEmail(job.applicationEmail)) {
      rejectionReasons.push("Application email uses a disposable email domain.");
    } else if (isFreeEmailDomain(job.applicationEmail)) {
      notes.push(`Application address uses a free provider (${job.applicationEmail}). Verify it on the official page.`);
    }
  }
  if (!job.company || job.company.trim().length < 2) {
    rejectionReasons.push("Company name is missing, so the vacancy cannot be verified.");
  }

  if (DEGREE_REQUIRED.test(fullText) && /degree (is )?required|must (have|hold) a (bachelor|master|degree)/i.test(fullText)) {
    notes.push("A formal degree is requested. Apply only if the employer accepts equivalent portfolio evidence.");
  }

  return {
    eligible: rejectionReasons.length === 0,
    rejectionReasons,
    notes,
    requiredExperienceYears,
    ageDays,
    roleMatched: role.matched,
  };
}

export { SKILL_ALIASES, DEGREE_REQUIRED };
