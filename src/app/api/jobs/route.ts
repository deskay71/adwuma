import { NextRequest } from "next/server";
import { json, requireUser } from "@/lib/api";
import { searchJobsWithDiagnostics } from "@/lib/jobs";
import { scoreJob } from "@/lib/match";
import { buildMatchInput } from "@/lib/agent";
import type { JobType } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const params = req.nextUrl.searchParams;
  const keywords = (params.get("keywords") || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 8);
  const jobType = (params.get("jobType") || "remote") as JobType;
  const limit = Math.min(120, Number(params.get("limit") || 60));

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
  ]);

  if (!profile) return json({ jobs: [], matches: [], errors: ["Profile not found"], counts: {} });

  const diagnostics = await searchJobsWithDiagnostics({
    keywords: keywords.length > 0 ? keywords : profile.keywords,
    jobType: ["remote", "onsite", "hybrid"].includes(jobType) ? jobType : profile.job_type,
    rapidApiKey: settings?.rapidapi_key ?? null,
    includeSample: true,
    limit,
    signal: req.signal,
  });

  const matchInput = buildMatchInput(profile);
  const matches = diagnostics.jobs
    .map((job) => ({ job, ...scoreJob(job, matchInput) }))
    .sort((a, b) => b.score - a.score);

  return json({
    matches: matches.slice(0, limit),
    errors: diagnostics.errors,
    counts: diagnostics.counts,
    keywords: keywords.length > 0 ? keywords : profile.keywords,
  });
}
