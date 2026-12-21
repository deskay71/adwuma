import { NextRequest } from "next/server";
import { json, fail, requireUser, parseJson } from "@/lib/api";
import type { RawJob } from "@/lib/jobs";
import { upsertJob } from "@/lib/job-store";
import { guessRecipientEmail } from "@/lib/email";
import { composeForProfile } from "@/lib/agent";
import { deliverApplicationEmail } from "@/lib/send-application";
import { FOLLOW_UP_DAYS } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const params = req.nextUrl.searchParams;
  const status = params.get("status");
  const q = (params.get("q") || "").trim().toLowerCase();
  const limit = Math.min(200, Number(params.get("limit") || 100));

  let query = supabase!
    .from("applications")
    .select("*, job:jobs(*)")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (status) query = query.eq("status", status);

  const { data, error: dbError } = await query;
  if (dbError) return fail(dbError.message, 500);

  let rows = data ?? [];
  if (q) {
    rows = rows.filter((row: any) =>
      `${row.job?.title ?? ""} ${row.job?.company ?? ""}`.toLowerCase().includes(q)
    );
  }

  return json({ applications: rows });
}

export async function POST(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const body = await parseJson<{ job?: RawJob; sendNow?: boolean }>(req);
  const job = body?.job;
  if (!job || !job.title || !job.company) return fail("A job is required.");

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
  ]);
  if (!profile) return fail("Complete your profile first.", 400);

  const jobId = await upsertJob(supabase!, job);
  if (!jobId) return fail("Could not save that job.", 500);

  const { data: existing } = await supabase!
    .from("applications")
    .select("*, job:jobs(*)")
    .eq("user_id", user!.id)
    .eq("job_id", jobId)
    .maybeSingle();

  if (existing) return json({ application: existing, alreadyExists: true });

  const email = composeForProfile(profile, job, settings?.tone ?? "warm");
  const recipient = guessRecipientEmail(job);

  const { data: application, error: insertError } = await supabase!
    .from("applications")
    .insert({
      user_id: user!.id,
      job_id: jobId,
      status: "draft",
      email_to: recipient || null,
      email_subject: email.subject,
      email_body: email.body,
      match_score: null,
      match_reasons: email.hooks,
      last_action_at: new Date().toISOString(),
    })
    .select("*, job:jobs(*)")
    .single();

  if (insertError) return fail(insertError.message, 500);

  await supabase!.from("events").insert({
    user_id: user!.id,
    application_id: application.id,
    kind: "applied",
    message: `Added ${job.title} at ${job.company}.`,
  });

  if (body?.sendNow && settings?.send_method === "smtp") {
    const outcome = await deliverApplicationEmail({
      supabase: supabase!,
      profile,
      settings,
      application,
      job: application.job,
    });
    if (outcome.ok) {
      const now = new Date().toISOString();
      const due = new Date(Date.now() + FOLLOW_UP_DAYS * 86_400_000).toISOString();
      const { data: updated } = await supabase!
        .from("applications")
        .update({ status: "sent", sent_at: now, follow_up_due: due, last_action_at: now })
        .eq("id", application.id)
        .select("*, job:jobs(*)")
        .single();
      return json({ application: updated, sent: true, to: outcome.to });
    }
    return json({ application, sent: false, sendError: outcome.message ?? outcome.reason });
  }

  return json({ application, alreadyExists: false });
}
