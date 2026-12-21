import type { Profile, Settings, JobType } from "./types";
import { searchJobsWithDiagnostics, type RawJob } from "./jobs";
import { scoreJob } from "./match";
import { composeEmail, type Tone, type ComposeProfile } from "./email";
import { analyzeCv } from "./cv";
import { FOLLOW_UP_DAYS } from "./constants";

export interface AgentRunInput {
  profile: Profile;
  settings: Settings;
  keywords: string[];
  jobType: JobType;
  limit: number;
  minScore: number;
  tone: Tone;
}

export interface AgentRunResult {
  searched: number;
  matched: number;
  errors: string[];
  counts: Record<string, number>;
  jobs: { job: RawJob; score: number; reasons: string[] }[];
}

/** The CV is the source of truth — re-analyse it whenever we compose or score. */
export function buildComposeProfile(profile: Profile): ComposeProfile {
  const analysis = profile.cv_text ? analyzeCv(profile.cv_text) : null;
  return {
    fullName: profile.full_name,
    headline: profile.headline ?? analysis?.headline ?? null,
    location: profile.location,
    yearsExperience: profile.years_experience || analysis?.yearsExperience || 0,
    skills: analysis && analysis.skills.length > 0 ? analysis.skills : [],
    portfolioUrl: profile.portfolio_url,
    achievements: analysis?.achievements ?? [],
  };
}

export function buildMatchInput(profile: Profile) {
  const analysis = profile.cv_text ? analyzeCv(profile.cv_text) : null;
  return {
    keywords: profile.keywords,
    skills: analysis?.skills ?? [],
    jobType: profile.job_type,
    cvText: profile.cv_text,
  };
}

export function defaultKeywords(profile: Profile): string[] {
  if (profile.keywords.length > 0) return profile.keywords;
  const analysis = profile.cv_text ? analyzeCv(profile.cv_text) : null;
  if (analysis && analysis.skills.length >= 2) return analysis.skills.slice(0, 4);
  if (profile.headline) return [profile.headline];
  return [];
}

export async function runAgent(input: AgentRunInput): Promise<AgentRunResult> {
  const keywords = input.keywords.length > 0 ? input.keywords : defaultKeywords(input.profile);

  const diagnostics = await searchJobsWithDiagnostics({
    keywords,
    jobType: input.jobType,
    rapidApiKey: input.settings.rapidapi_key,
    includeSample: true,
    limit: 120,
  });

  const matchInput = buildMatchInput(input.profile);
  const scored = diagnostics.jobs
    .map((job) => ({ job, ...scoreJob(job, matchInput) }))
    .filter((m) => m.score >= input.minScore)
    .sort((a, b) => b.score - a.score);

  return {
    searched: diagnostics.jobs.length,
    matched: scored.length,
    errors: diagnostics.errors,
    counts: diagnostics.counts,
    jobs: scored.slice(0, input.limit),
  };
}

export function composeForProfile(profile: Profile, job: RawJob, tone: Tone) {
  return composeEmail(buildComposeProfile(profile), job, {
    tone,
    attachCv: Boolean(profile.cv_file_path),
  });
}

export function followUpDueDate(): string {
  return new Date(Date.now() + FOLLOW_UP_DAYS * 86_400_000).toISOString();
}
