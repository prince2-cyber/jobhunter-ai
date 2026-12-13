import type { ScoreBreakdownItem, ScoreVerdict } from "@/lib/types";
import {
  DEGREE_REQUIRED,
  SKILL_ALIASES,
  evaluateEligibility,
  type EvaluableJob,
  type EvaluablePreferences,
  type EvaluableProfile,
} from "./eligibility";

export interface ScoreInput {
  job: EvaluableJob;
  profile: EvaluableProfile;
  preferences: EvaluablePreferences;
  now?: Date;
}

export interface ScoreResult {
  score: number;
  verdict: ScoreVerdict;
  reasons: string[];
  rejectionReasons: string[];
  breakdown: ScoreBreakdownItem[];
}

const WEIGHTS = {
  role: 25,
  skills: 25,
  experience: 15,
  education: 5,
  geography: 15,
  remote: 10,
  freshness: 5,
} as const;

function skillMatchRatio(jobText: string, skills: string[]): { ratio: number; matched: string[] } {
  if (skills.length === 0) return { ratio: 0, matched: [] };
  const lower = jobText.toLowerCase();
  const matched: string[] = [];
  for (const skill of skills) {
    const aliases = SKILL_ALIASES[skill.toLowerCase()] ?? [skill.toLowerCase()];
    if (aliases.some((alias) => lower.includes(alias))) matched.push(skill);
  }
  return { ratio: matched.length / skills.length, matched };
}

export function scoreJob({ job, profile, preferences, now = new Date() }: ScoreInput): ScoreResult {
  const eligibility = evaluateEligibility(job, profile, preferences, now);
  const breakdown: ScoreBreakdownItem[] = [];
  const reasons: string[] = [];
  const jobText = `${job.title}\n${job.descriptionText}`;
  const titleLower = job.title.toLowerCase();

  // --- Role relevance ------------------------------------------------------
  let rolePoints = 4;
  if (eligibility.roleMatched) {
    const isTitleMatch = titleLower.includes(eligibility.roleMatched);
    rolePoints = isTitleMatch ? WEIGHTS.role : 17;
    reasons.push(
      isTitleMatch
        ? `Title matches your "${eligibility.roleMatched}" preference.`
        : `Description mentions "${eligibility.roleMatched}" work.`,
    );
  } else {
    reasons.push("No clear match with your configured career preferences.");
  }
  breakdown.push({
    label: "Role relevance",
    points: rolePoints,
    max: WEIGHTS.role,
    detail: eligibility.roleMatched
      ? `Matched "${eligibility.roleMatched}".`
      : "No career keyword matched the title or description.",
  });

  // --- Skills --------------------------------------------------------------
  const skills = skillMatchRatio(jobText, profile.skills);
  const skillPoints = Math.round(skills.ratio * WEIGHTS.skills);
  breakdown.push({
    label: "Skills compatibility",
    points: skillPoints,
    max: WEIGHTS.skills,
    detail:
      skills.matched.length > 0
        ? `Found ${skills.matched.length} of ${profile.skills.length} listed skills: ${skills.matched.join(", ")}.`
        : "None of your listed skills appear in the vacancy text.",
  });
  if (skills.matched.length > 0) reasons.push(`Skills found in the job: ${skills.matched.join(", ")}.`);

  // --- Experience ----------------------------------------------------------
  const required = eligibility.requiredExperienceYears;
  let experiencePoints: number;
  let experienceDetail: string;
  if (required === null) {
    experiencePoints = 12;
    experienceDetail = "No explicit experience requirement. Entry level is plausible.";
  } else if (required <= 1) {
    experiencePoints = WEIGHTS.experience;
    experienceDetail = `Requires ${required} year(s). Fits your entry-level profile.`;
  } else if (required <= preferences.max_experience_years) {
    experiencePoints = 10;
    experienceDetail = `Requires ${required} years. Within your ${preferences.max_experience_years}-year limit.`;
  } else {
    experiencePoints = 0;
    experienceDetail = `Requires ${required} years, above your limit.`;
  }
  breakdown.push({
    label: "Experience fit",
    points: experiencePoints,
    max: WEIGHTS.experience,
    detail: experienceDetail,
  });

  // --- Education -----------------------------------------------------------
  const degreeRequired = DEGREE_REQUIRED.test(jobText);
  const educationPoints = degreeRequired ? 1 : WEIGHTS.education;
  breakdown.push({
    label: "Education fit",
    points: educationPoints,
    max: WEIGHTS.education,
    detail: degreeRequired
      ? "A formal degree is mentioned. Your uncommon.org qualification must be presented as equivalent experience."
      : "No formal degree requirement found.",
  });

  // --- Geography -----------------------------------------------------------
  const remoteWorldwide = /\b(anywhere|worldwide|global)\b/i.test(job.location);
  const africaFriendly = /\b(africa|zimbabwe|emea)\b/i.test(`${job.location} ${job.descriptionText}`);
  const zimbabweOnsite = !job.isRemote && /zimbabwe/i.test(job.location);
  let geographyPoints = 6;
  let geographyDetail = job.location || "Location not specified.";
  if (job.isRemote && remoteWorldwide) {
    geographyPoints = WEIGHTS.geography;
    geographyDetail = "Remote, open worldwide.";
  } else if (job.isRemote && africaFriendly) {
    geographyPoints = 13;
    geographyDetail = "Remote and open to Africa or Zimbabwe.";
  } else if (zimbabweOnsite) {
    geographyPoints = WEIGHTS.geography;
    geographyDetail = "On-site in Zimbabwe.";
  } else if (job.isRemote) {
    geographyPoints = 8;
    geographyDetail = "Remote, but the region is not confirmed for Africa.";
  }
  breakdown.push({
    label: "Geographic eligibility",
    points: geographyPoints,
    max: WEIGHTS.geography,
    detail: geographyDetail,
  });

  // --- Remote --------------------------------------------------------------
  const remotePoints = job.isRemote ? WEIGHTS.remote : /hybrid/i.test(job.location) ? 5 : 3;
  breakdown.push({
    label: "Remote work",
    points: remotePoints,
    max: WEIGHTS.remote,
    detail: job.isRemote ? "Fully remote." : "On-site or hybrid.",
  });

  // --- Freshness -----------------------------------------------------------
  const ageDays = eligibility.ageDays;
  const freshnessPoints = ageDays === null ? 3 : ageDays <= 3 ? 5 : ageDays <= 7 ? 4 : ageDays <= 14 ? 2 : 0;
  breakdown.push({
    label: "Publication recency",
    points: freshnessPoints,
    max: WEIGHTS.freshness,
    detail: ageDays === null ? "Publication date unknown." : `Published ${ageDays} day(s) ago.`,
  });

  const rawScore = breakdown.reduce((sum, item) => sum + item.points, 0);
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  reasons.unshift(...eligibility.notes);

  const minScore = preferences.min_score ?? 60;
  const qualifyingScore = Math.max(0, minScore - 10);
  let verdict: ScoreVerdict;
  if (eligibility.rejectionReasons.length > 0) verdict = "rejected";
  else if (score >= qualifyingScore) verdict = "qualified";
  else if (score >= Math.max(0, qualifyingScore - 10)) verdict = "review";
  else verdict = "rejected";

  const rejectionReasons = [...eligibility.rejectionReasons];
  if (verdict === "rejected" && rejectionReasons.length === 0) {
    rejectionReasons.push(`Compatibility score ${score} is below your review threshold of ${Math.max(0, qualifyingScore - 10)}.`);
  }

  return { score, verdict, reasons, rejectionReasons, breakdown };
}

export { WEIGHTS };
