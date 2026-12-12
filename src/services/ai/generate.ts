import { z } from "zod";
import type { Profile } from "@/lib/types";
import { log } from "@/lib/logger";
import { SKILL_ALIASES } from "../eligibility";
import { buildJobBlock, buildProfileFacts, detectPromptInjection, PROMPT_VERSION, SYSTEM_PROMPT, type JobPromptPayload } from "./prompts";

export interface GeneratedApplication {
  subject: string;
  body: string;
  coverLetter: string;
  cvSummary: string;
  generator: "openai" | "template";
  promptVersion: string;
  injectionFlags: string[];
}

const responseSchema = z.object({
  subject: z.string().min(4).max(160),
  body: z.string().min(80).max(4000),
  coverLetter: z.string().min(60).max(6000),
  cvSummary: z.string().min(40).max(3000),
});

const FORBIDDEN_CLAIMS = [
  /\b\d+\+? years of (professional |paid )?experience\b/i,
  /\b(worked|working) (at|for) [A-Z][\w&.\- ]+\b/,
  /\b(bachelor|master|phd|bsc|msc|degree) in\b/i,
  /\bcertified in\b/i,
  /\baward[- ]winning\b/i,
  /\b(reference|references) available\b/i,
];

/** True when the text adds claims the profile does not support. */
export function findUnsupportedClaims(text: string, profile: Profile): string[] {
  const problems: string[] = [];
  for (const pattern of FORBIDDEN_CLAIMS) {
    if (pattern.test(text)) problems.push(pattern.source);
  }
  // A degree title would contradict the uncommon.org qualification.
  if (/degree/i.test(text) && !/uncommon\.org/i.test(text) && !/uncommon\.org/i.test(profile.education)) {
    problems.push("mentions a degree");
  }
  return problems;
}

function matchedSkills(jobText: string, skills: string[]): string[] {
  const lower = jobText.toLowerCase();
  return skills.filter((skill) => {
    const aliases = SKILL_ALIASES[skill.toLowerCase()] ?? [skill.toLowerCase()];
    return aliases.some((alias) => lower.includes(alias));
  });
}

function firstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0];
  return first || "there";
}

/** Deterministic, profile-only fallback used when the model is unavailable. */
export function buildTemplateApplication(profile: Profile, job: JobPromptPayload): GeneratedApplication {
  const skills = matchedSkills(`${job.title} ${job.descriptionText}`, profile.skills);
  const topSkills = (skills.length > 0 ? skills : profile.skills).slice(0, 4);
  const portfolioUrl = profile.portfolio_url || "https://princemwanda.vercel.app/";
  const portfolioLine = `My portfolio (PDF attached) and my website portfolio: ${portfolioUrl}.`;

  const subject = `Application: ${job.title} — ${profile.full_name}`;
  const body = [
    `Hello ${job.company} team,`,
    "",
    `I am applying for the ${job.title} role${job.location ? ` (${job.location})` : ""}. I am an ${profile.experience_level.toLowerCase()} ${profile.primary_career.toLowerCase()} based in ${profile.location}.`,
    "",
    `My work focuses on ${topSkills.join(", ").toLowerCase()}. I can support ${job.company} with design work that is practical, well organised and ready to use.`,
    "",
    portfolioLine,
    "The attached PDF portfolio shows my own work. My profile details are below.",
    "",
    "Thank you for your time.",
    "",
    profile.full_name,
    profile.email,
    profile.location,
  ].join("\n");

  const coverLetter = [
    `Dear ${job.company} hiring team,`,
    "",
    `I am writing to apply for the ${job.title} position. I am a ${profile.experience_level.toLowerCase()} ${profile.primary_career.toLowerCase()} based in ${profile.location}.`,
    "",
    `The role asks for ${topSkills.join(", ").toLowerCase()}. These are the areas I practice and can show in my portfolio. I work with Figma, Adobe Photoshop and Canva, and I use AI-assisted tools to move from idea to finished design faster.`,
    "",
    `My education: ${profile.education || "practical design training"}. ${portfolioLine}`,
    "",
    "I would welcome the chance to discuss how I can help your team.",
    "",
    "Kind regards,",
    profile.full_name,
    profile.email,
  ].join("\n");

  const cvSummary = [
    `${profile.full_name} — ${profile.primary_career}`,
    profile.location,
    `Experience level: ${profile.experience_level}`,
    `Education: ${profile.education}`,
    `Skills: ${profile.skills.join(", ")}`,
    portfolioLine,
  ].join("\n");

  return {
    subject,
    body,
    coverLetter,
    cvSummary,
    generator: "template",
    promptVersion: PROMPT_VERSION,
    injectionFlags: detectPromptInjection(job.descriptionText),
  };
}

export interface GenerateOptions {
  profile: Profile;
  job: JobPromptPayload;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

export async function generateApplication(options: GenerateOptions): Promise<GeneratedApplication> {
  const { profile, job } = options;
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const injectionFlags = detectPromptInjection(job.descriptionText);

  if (!apiKey) {
    return buildTemplateApplication(profile, job);
  }

  const userPrompt = `${buildProfileFacts(profile)}

${buildJobBlock(job)}

Write the application. Return JSON:
{
  "subject": "specific subject line for this role and company",
  "body": "application email body, greeting to the company, closing with the candidate name",
  "coverLetter": "role-specific cover letter",
  "cvSummary": "CV summary built only from the profile facts"
}`;

  try {
    const response = await (options.fetchImpl ?? fetch)("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenAI HTTP ${response.status}: ${detail.slice(0, 300)}`);
    }

    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("OpenAI returned an empty response");

    const parsed = responseSchema.safeParse(JSON.parse(content));
    if (!parsed.success) throw new Error(`OpenAI response failed validation: ${parsed.error.issues[0]?.message ?? "unknown"}`);

    const combined = `${parsed.data.subject}\n${parsed.data.body}\n${parsed.data.coverLetter}\n${parsed.data.cvSummary}`;
    const unsupported = findUnsupportedClaims(combined, profile);
    if (unsupported.length > 0) {
      log("warn", "ai.unsupported_claims", { issues: unsupported });
      return buildTemplateApplication(profile, job);
    }

    return {
      ...parsed.data,
      generator: "openai",
      promptVersion: PROMPT_VERSION,
      injectionFlags,
    };
  } catch (error) {
    log("warn", "ai.generation_fallback", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return buildTemplateApplication(profile, job);
  }
}

export { firstName };
