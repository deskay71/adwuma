import type { JobType } from "./types";
import { normalizeText, stripHtml, truncate } from "./utils";
import type { RawJob } from "./jobs";

export interface MatchInput {
  keywords: string[];
  skills: string[];
  jobType: JobType;
  cvText?: string | null;
}

export interface MatchResult {
  score: number;
  reasons: string[];
  matchedSkills: string[];
  matchedKeywords: string[];
}

function haystack(job: RawJob): string {
  return normalizeText(`${job.title} ${job.tags.join(" ")}`);
}

function bodyText(job: RawJob): string {
  return normalizeText(`${stripHtml(job.description)} ${job.company}`);
}

export function scoreJob(job: RawJob, input: MatchInput): MatchResult {
  const reasons: string[] = [];
  let score = 18;

  const keywords = input.keywords.map((k) => normalizeText(k)).filter(Boolean);
  const skills = input.skills.map((s) => normalizeText(s)).filter(Boolean);
  const titleTags = haystack(job);
  const body = bodyText(job);

  const matchedKeywords = keywords.filter((k) => titleTags.includes(k) || body.includes(k));
  const keywordTitleHits = keywords.filter((k) => titleTags.includes(k));

  if (keywordTitleHits.length > 0) {
    const pts = Math.min(34, keywordTitleHits.length * 17);
    score += pts;
    reasons.push(`Role title matches ${keywordTitleHits.slice(0, 3).join(", ")}`);
  } else if (matchedKeywords.length > 0) {
    const pts = Math.min(16, matchedKeywords.length * 6);
    score += pts;
    reasons.push(`Matches your search: ${matchedKeywords.slice(0, 3).join(", ")}`);
  }

  const matchedSkills = skills.filter((s) => body.includes(s));
  if (matchedSkills.length > 0) {
    const pts = Math.min(24, matchedSkills.length * 7);
    score += pts;
    reasons.push(`Uses your skills: ${matchedSkills.slice(0, 3).join(", ")}`);
  }

  if (input.jobType === "remote" && job.remote) {
    score += 12;
    reasons.push("Remote-friendly");
  } else if (input.jobType === "onsite" && !job.remote) {
    score += 12;
    reasons.push("On-site role");
  } else if (input.jobType === "hybrid") {
    score += 8;
    reasons.push("Flexible work setup");
  } else {
    score -= 16;
    reasons.push("Work setup differs from your preference");
  }

  if (job.postedAt) {
    const ageDays = (Date.now() - new Date(job.postedAt).getTime()) / 86_400_000;
    if (ageDays <= 3) {
      score += 10;
      reasons.push("Posted in the last 3 days");
    } else if (ageDays <= 7) {
      score += 6;
      reasons.push("Posted this week");
    } else if (ageDays <= 21) {
      score += 2;
    } else {
      score -= 4;
    }
  }

  if (job.description && job.description.length > 200) score += 4;
  if (job.salary) score += 2;

  if (input.cvText) {
    const cv = normalizeText(input.cvText);
    const overlap = skills.filter((s) => cv.includes(s)).length;
    if (overlap > 5) score += 4;
  }

  if (reasons.length === 0) reasons.push("Broad match to your profile");

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons: reasons.slice(0, 5),
    matchedSkills,
    matchedKeywords,
  };
}

export function rankJobs(jobs: RawJob[], input: MatchInput): MatchResult[] {
  return jobs
    .map((job) => scoreJob(job, input))
    .sort((a, b) => b.score - a.score);
}

export function filterByScore(jobs: RawJob[], input: MatchInput, minScore = 45): MatchResult[] {
  return rankJobs(jobs, input).filter((m) => m.score >= minScore);
}

export { truncate };
