export type JobType = "remote" | "onsite" | "hybrid";

export type ApplicationStatus =
  | "draft"
  | "sent"
  | "replied"
  | "interview"
  | "offer"
  | "rejected"
  | "archived";

export type SendMethod = "gmail-compose" | "smtp";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  headline: string | null;
  portfolio_url: string | null;
  location: string;
  job_type: JobType;
  keywords: string[];
  years_experience: number;
  cv_text: string | null;
  cv_file_path: string | null;
  cv_file_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Settings {
  user_id: string;
  send_method: SendMethod;
  gmail_address: string | null;
  gmail_app_password: string | null;
  daily_cap: number;
  auto_apply: boolean;
  rapidapi_key: string | null;
  /** Which chat-completions provider the optional polish step uses. */
  llm_provider: "openai" | "groq" | "gemini" | "openrouter";
  llm_api_key: string | null;
  llm_model: string | null;
  tone: "warm" | "direct" | "bold";
  updated_at: string;
}

export interface Job {
  id: string;
  external_id: string | null;
  source: string;
  title: string;
  company: string;
  company_url: string | null;
  location: string | null;
  country: string | null;
  remote: boolean;
  employment_type: string | null;
  url: string;
  description: string;
  salary: string | null;
  tags: string[];
  created_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  email_to: string | null;
  email_subject: string | null;
  email_body: string | null;
  match_score: number | null;
  match_reasons: string[];
  sent_at: string | null;
  replied_at: string | null;
  interview_at: string | null;
  last_action_at: string | null;
  follow_up_due: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  job?: Job;
}

export interface JobMatch {
  job: Job;
  score: number;
  reasons: string[];
}

export interface Stats {
  total: number;
  draft: number;
  sent: number;
  replied: number;
  interview: number;
  offer: number;
  rejected: number;
  responseRate: number;
  needsAction: number;
  thisWeek: number;
  byDay: { day: string; count: number }[];
}

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  replied: "Replied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  archived: "Archived",
};

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  remote: "Remote",
  onsite: "On-site (Ghana)",
  hybrid: "Hybrid",
};
