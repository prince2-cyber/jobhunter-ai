import type {
  Application,
  ApplicationDocument,
  AutomationRun,
  AutomationSettings,
  ConnectedAccount,
  DiscoveredJob,
  EmailLog,
  JobPreferences,
  JobScore,
  Profile,
  RecruiterContact,
} from "./types";

/**
 * Hand-written Database type for the Supabase client.
 * It mirrors supabase/migrations/0001_init.sql.
 *
 * Row/Insert/Update types are intersected with Record<string, unknown> so the
 * schema satisfies Supabase's GenericTable constraint (interfaces alone are
 * not assignable to an index signature type).
 */

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row & Record<string, unknown>;
  Insert: Insert & Record<string, unknown>;
  Update: Update & Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<Profile, Partial<Profile> & { id: string; email: string }, Partial<Profile>>;
      job_preferences: Table<JobPreferences, Partial<JobPreferences> & { user_id: string }, Partial<JobPreferences>>;
      automation_settings: Table<
        AutomationSettings,
        Partial<AutomationSettings> & { user_id: string },
        Partial<AutomationSettings>
      >;
      discovered_jobs: Table<
        DiscoveredJob,
        Partial<DiscoveredJob> & {
          user_id: string;
          source: DiscoveredJob["source"];
          source_job_id: string;
          source_url: string;
          company: string;
          company_normalized: string;
          title: string;
          title_normalized: string;
          location: string;
          is_remote: boolean;
          description_text: string;
          dedupe_hash: string;
        },
        Partial<DiscoveredJob>
      >;
      job_scores: Table<JobScore, Partial<JobScore> & { user_id: string; job_id: string }, Partial<JobScore>>;
      applications: Table<
        Application,
        Partial<Application> & { user_id: string; job_id: string },
        Partial<Application>
      >;
      application_documents: Table<
        ApplicationDocument,
        Partial<ApplicationDocument> & { user_id: string; application_id: string },
        Partial<ApplicationDocument>
      >;
      connected_accounts: Table<
        ConnectedAccount,
        Partial<ConnectedAccount> & {
          user_id: string;
          provider: "gmail";
          access_token_encrypted: string;
        },
        Partial<ConnectedAccount>
      >;
      automation_runs: Table<
        AutomationRun,
        Partial<AutomationRun> & { run_key: string },
        Partial<AutomationRun>
      >;
      email_logs: Table<
        EmailLog,
        Partial<EmailLog> & { user_id: string; to_email: string; subject: string },
        Partial<EmailLog>
      >;
      recruiter_contacts: Table<
        RecruiterContact,
        Partial<RecruiterContact> & { user_id: string; company: string; email: string },
        Partial<RecruiterContact>
      >;
    };
    Views: {
      connected_accounts_safe: {
        Row: {
          id: string;
          user_id: string;
          provider: "gmail";
          account_email: string | null;
          status: "active" | "revoked" | "error";
          connected_at: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
    };
    Functions: {};
    Enums: {};
    CompositeTypes: {};
  };
}
