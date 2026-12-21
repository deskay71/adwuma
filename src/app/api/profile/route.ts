import { json, fail, requireUser, parseJson } from "@/lib/api";
import type { JobType } from "@/lib/types";

export async function GET() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
  ]);

  return json({ profile, settings });
}

export async function PUT(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const body = await parseJson<{
    full_name?: string;
    headline?: string;
    portfolio_url?: string;
    location?: string;
    job_type?: JobType;
    keywords?: string[];
    years_experience?: number;
    cv_text?: string | null;
  }>(req);
  if (!body) return fail("Invalid request body");

  const allowedJobTypes: JobType[] = ["remote", "onsite", "hybrid"];
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const key of ["full_name", "headline", "portfolio_url", "location", "cv_text"] as const) {
    if (key in body) payload[key] = body[key];
  }
  if (body.job_type && allowedJobTypes.includes(body.job_type)) payload.job_type = body.job_type;
  if (Array.isArray(body.keywords)) {
    payload.keywords = body.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof body.years_experience === "number") {
    payload.years_experience = Math.max(0, Math.min(50, Math.round(body.years_experience)));
  }

  const { data, error: dbError } = await supabase!
    .from("profiles")
    .update(payload)
    .eq("id", user!.id)
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);
  return json({ profile: data });
}
