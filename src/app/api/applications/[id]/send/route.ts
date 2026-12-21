import { json, fail, requireUser } from "@/lib/api";
import { deliverApplicationEmail } from "@/lib/send-application";
import { gmailComposeUrl } from "@/lib/email";
import { FOLLOW_UP_DAYS } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const [{ data: profile }, { data: settings }, { data: application }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
    supabase!.from("applications").select("*, job:jobs(*)").eq("id", id).eq("user_id", user!.id).single(),
  ]);

  if (!application) return fail("Application not found.", 404);

  const outcome = await deliverApplicationEmail({
    supabase: supabase!,
    profile: profile!,
    settings: settings!,
    application,
    job: application.job,
  });

  if (outcome.ok) {
    const now = new Date().toISOString();
    const due = new Date(Date.now() + FOLLOW_UP_DAYS * 86_400_000).toISOString();
    const { data: updated, error: dbError } = await supabase!
      .from("applications")
      .update({ status: "sent", sent_at: now, follow_up_due: due, last_action_at: now })
      .eq("id", id)
      .eq("user_id", user!.id)
      .select("*, job:jobs(*)")
      .single();

    if (dbError) return fail(dbError.message, 500);

    await supabase!.from("events").insert({
      user_id: user!.id,
      application_id: id,
      kind: "email_sent",
      message: `Sent to ${outcome.to}`,
    });

    return json({ ok: true, to: outcome.to, application: updated });
  }

  const composeUrl = gmailComposeUrl({
    to: application.email_to ?? undefined,
    subject: application.email_subject ?? "",
    body: application.email_body ?? "",
  });

  return json({
    ok: false,
    reason: outcome.reason,
    message: outcome.message,
    composeUrl,
    application,
  });
}
