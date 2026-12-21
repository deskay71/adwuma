import { json, fail, requireUser, parseJson } from "@/lib/api";
import { runAgent, composeForProfile } from "@/lib/agent";
import { upsertJob } from "@/lib/job-store";
import { guessRecipientEmail } from "@/lib/email";
import { deliverApplicationEmail } from "@/lib/send-application";
import { FOLLOW_UP_DAYS } from "@/lib/constants";
import type { JobType } from "@/lib/types";

export async function POST(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const body = await parseJson<{
    keywords?: string[];
    jobType?: JobType;
    limit?: number;
    minScore?: number;
    autoSend?: boolean;
  }>(req);

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
  ]);

  if (!profile) return fail("Profile not found", 404);

  const keywords = body?.keywords?.length
    ? body.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 8)
    : profile.keywords;
  const jobType = body?.jobType ?? profile.job_type;

  const result = await runAgent({
    profile,
    settings: settings ?? {
      user_id: user!.id,
      send_method: "gmail-compose",
      gmail_address: null,
      gmail_app_password: null,
      daily_cap: 10,
      auto_apply: false,
      rapidapi_key: null,
      llm_provider: "groq",
      llm_api_key: null,
      llm_model: null,
      tone: "warm",
      updated_at: new Date().toISOString(),
    },
    keywords,
    jobType,
    limit: 10,
    minScore: body?.minScore ?? 45,
    tone: settings?.tone ?? "warm",
  });

  if (keywords.length === 0) {
    return fail("Add a few keywords (or upload your CV) so Adwuma knows what to look for.");
  }

  // Already-applied jobs.
  const { data: existing } = await supabase!
    .from("applications")
    .select("id, jobs!inner(source, external_id)")
    .eq("user_id", user!.id);

  const appliedKeys = new Set(
    (existing ?? []).map((row: any) => `${row.jobs?.source}:${row.jobs?.external_id}`)
  );

  // Respect the daily cap for new applications.
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { count: todayCount } = await supabase!
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user!.id)
    .gte("created_at", startOfDay.toISOString());

  const cap = Math.max(0, (settings?.daily_cap ?? 10) - (todayCount ?? 0));
  const wanted = Math.min(body?.limit ?? 8, cap, result.jobs.length);

  const created: any[] = [];
  let sent = 0;
  const failures: string[] = [];

  for (const candidate of result.jobs.slice(0, wanted)) {
    const job = candidate.job;
    const key = `${job.source}:${job.externalId}`;
    if (appliedKeys.has(key)) continue;

    try {
      const jobId = await upsertJob(supabase!, job);
      if (!jobId) continue;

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
          match_score: candidate.score,
          match_reasons: candidate.reasons,
          last_action_at: new Date().toISOString(),
        })
        .select("*, job:jobs(*)")
        .single();

      if (insertError) {
        failures.push(insertError.message);
        continue;
      }

      await supabase!.from("events").insert({
        user_id: user!.id,
        application_id: application.id,
        kind: "applied",
        message: `Adwuma drafted an application for ${job.title} at ${job.company} (match ${candidate.score}%).`,
      });

      if (body?.autoSend && settings?.send_method === "smtp") {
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
          await supabase!
            .from("applications")
            .update({ status: "sent", sent_at: now, follow_up_due: due, last_action_at: now })
            .eq("id", application.id);
          await supabase!.from("events").insert({
            user_id: user!.id,
            application_id: application.id,
            kind: "email_sent",
            message: `Sent to ${outcome.to}`,
          });
          sent += 1;
        } else {
          failures.push(`${job.company}: ${outcome.message ?? outcome.reason}`);
        }
      }

      created.push(application);
      appliedKeys.add(key);
    } catch (e) {
      failures.push(e instanceof Error ? e.message : "Unexpected error");
    }
  }

  return json({
    searched: result.searched,
    matched: result.matched,
    created: created.length,
    sent,
    capRemaining: cap,
    errors: [...result.errors, ...failures],
    counts: result.counts,
    applications: created,
    skippedExisting: (existing ?? []).length,
  });
}
