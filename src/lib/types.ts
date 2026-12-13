/** Domain types shared by the UI, API routes and services. */

export type JobSource =
  | "remotive"
  | "remoteok"
  | "weworkremotely"
  | "himalayas"
  | "jobicy"
  | "arbeitnow"
  | "company_feed"
  | "linkedin"
  | "wellfound"
  | "indeed"
  | "behance"
  | "dribbble"
  | "manual";

export type ApplicationMethod = "email" | "url" | "form" | "unknown";

export type ScoreVerdict = "qualified" | "review" | "rejected";

export type ApplicationStatus =
  | "queued"
  | "sent"
  | "failed"
  | "action_required"
  | "skipped"
  | "interview"
  | "rejected_by_employer";

export type RunStatus = "running" | "succeeded" | "failed" | "partial";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  location: string;
  primary_career: string;
  additional_careers: string[];
  skills: string[];
  experience_level: string;
  education: string;
  portfolio_url: string | null;
  portfolio_path: string | null;
  phone: string | null;
  summary: string | null;
  links: Record<string, string>;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface JobPreferences {
  user_id: string;
  role_keywords: string[];
  excluded_keywords: string[];
  remote_only: boolean;
  allow_onsite_zimbabwe: boolean;
  allowed_locations: string[];
  max_experience_years: number;
  max_job_age_days: number;
  min_score: number;
  excluded_companies: string[];
  created_at: string;
  updated_at: string;
}

export interface AutomationSettings {
  user_id: string;
  auto_send: boolean;
  daily_limit: number;
  delay_seconds: number;
  paused: boolean;
  pause_reason: string | null;
  notify_email: string | null;
  updated_at: string;
}

export interface DiscoveredJob {
  id: string;
  user_id: string;
  source: JobSource;
  source_job_id: string;
  source_url: string;
  company: string;
  company_normalized: string;
  title: string;
  title_normalized: string;
  location: string;
  is_remote: boolean;
  employment_type: string | null;
  salary_text: string | null;
  published_at: string | null;
  application_method: ApplicationMethod;
  application_url: string | null;
  application_email: string | null;
  description_text: string;
  raw: Record<string, unknown>;
  dedupe_hash: string;
  first_seen_at: string;
}

export interface ScoreBreakdownItem {
  label: string;
  points: number;
  max: number;
  detail: string;
}

export interface JobScore {
  id: string;
  user_id: string;
  job_id: string;
  score: number;
  verdict: ScoreVerdict;
  reasons: string[];
  rejection_reasons: string[];
  breakdown: ScoreBreakdownItem[];
  prompt_version: string;
  evaluated_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  mode: "auto" | "manual";
  recipient_email: string | null;
  subject: string | null;
  body: string | null;
  sent_at: string | null;
  gmail_message_id: string | null;
  gmail_thread_id: string | null;
  error: string | null;
  action_required_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationDocument {
  id: string;
  user_id: string;
  application_id: string;
  kind: "cover_letter" | "cv_summary" | "portfolio_reference";
  title: string;
  content: string;
  created_at: string;
}

export interface ConnectedAccount {
  id: string;
  user_id: string;
  provider: "gmail";
  account_email: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  token_expiry: string | null;
  scopes: string[];
  status: "active" | "revoked" | "error";
  connected_at: string;
}

export interface AutomationRun {
  id: string;
  user_id: string | null;
  run_key: string;
  trigger: "cron" | "manual";
  status: RunStatus;
  started_at: string;
  finished_at: string | null;
  stats: RunStats;
  error: string | null;
}

export interface RunStats {
  fetched: number;
  inserted: number;
  duplicates: number;
  evaluated: number;
  qualified: number;
  rejected: number;
  generated: number;
  sent: number;
  actionRequired: number;
  failed: number;
  sources: Array<{ source: string; fetched: number; error?: string; unavailable?: string }>;
}

export interface EmailLog {
  id: string;
  user_id: string;
  application_id: string | null;
  to_email: string;
  subject: string;
  status: "sent" | "failed" | "dry_run";
  provider: "gmail" | "none";
  provider_message_id: string | null;
  error: string | null;
  created_at: string;
}

export interface RecruiterContact {
  id: string;
  user_id: string;
  company: string;
  email: string;
  name: string | null;
  role: string | null;
  source_url: string | null;
  verified: boolean;
  verification_method: string | null;
  created_at: string;
}

export interface DashboardMetrics {
  discovered: number;
  qualified: number;
  sent: number;
  pending: number;
  rejected: number;
  interviews: number;
  responseRate: number;
}

/** Normalized job as delivered by a discovery adapter. */
export interface RawJob {
  source: JobSource;
  sourceJobId: string;
  sourceUrl: string;
  company: string;
  title: string;
  location: string;
  isRemote: boolean;
  employmentType?: string | null;
  salaryText?: string | null;
  publishedAt?: string | null;
  applicationMethod?: ApplicationMethod;
  applicationUrl?: string | null;
  applicationEmail?: string | null;
  descriptionText: string;
  raw?: Record<string, unknown>;
}
