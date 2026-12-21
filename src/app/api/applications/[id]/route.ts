import { json, fail, requireUser, parseJson } from "@/lib/api";
import type { ApplicationStatus } from "@/lib/types";
import { FOLLOW_UP_DAYS } from "@/lib/constants";

const STATUSES: ApplicationStatus[] = [
  "draft",
  "sent",
  "replied",
  "interview",
  "offer",
  "rejected",
  "archived",
];

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const { data, error: dbError } = await supabase!
    .from("applications")
    .select("*, job:jobs(*)")
    .eq("id", id)
    .eq("user_id", user!.id)
    .single();

  if (dbError) return fail("Application not found.", 404);
  return json({ application: data });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const body = await parseJson<{
    status?: ApplicationStatus;
    notes?: string;
    email_subject?: string;
    email_body?: string;
    email_to?: string;
    interview_at?: string | null;
    follow_up_due?: string | null;
    match_score?: number | null;
  }>(req);
  if (!body) return fail("Invalid request body");

  const { data: current } = await supabase!
    .from("applications")
    .select("*")
    .eq("id", id)
    .eq("user_id", user!.id)
    .single();
  if (!current) return fail("Application not found.", 404);

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (body.status) {
    if (!STATUSES.includes(body.status)) return fail("Unknown status.");
    payload.status = body.status;
    const now = new Date().toISOString();
    if (body.status === "sent" && !current.sent_at) {
      payload.sent_at = now;
      payload.follow_up_due = new Date(Date.now() + FOLLOW_UP_DAYS * 86_400_000).toISOString();
    }
    if (body.status === "replied") payload.replied_at = current.replied_at ?? new Date().toISOString();
    if (body.status === "interview" && !current.interview_at) {
      payload.interview_at = body.interview_at ?? new Date().toISOString();
    }
    if (body.status === "offer") payload.last_action_at = now;
    payload.last_action_at = now;
  }

  for (const key of ["notes", "email_subject", "email_body", "email_to"] as const) {
    if (key in body) payload[key] = body[key];
  }
  if ("interview_at" in body) payload.interview_at = body.interview_at;
  if ("follow_up_due" in body) payload.follow_up_due = body.follow_up_due;
  if ("match_score" in body) payload.match_score = body.match_score;

  const { data, error: dbError } = await supabase!
    .from("applications")
    .update(payload)
    .eq("id", id)
    .eq("user_id", user!.id)
    .select("*, job:jobs(*)")
    .single();

  if (dbError) return fail(dbError.message, 500);

  const events: { kind: string; message: string }[] = [];
  if (body.status && body.status !== current.status) {
    const labels: Record<string, string> = {
      sent: "Marked as sent",
      replied: "Logged a reply",
      interview: "Interview scheduled",
      offer: "Offer received",
      rejected: "Marked as rejected",
      archived: "Archived",
      draft: "Moved back to draft",
    };
    events.push({
      kind: body.status,
      message: `${labels[body.status]} — ${data.job?.title ?? "application"} at ${data.job?.company ?? ""}.`,
    });
  }
  if (events.length > 0) {
    await supabase!.from("events").insert(
      events.map((e) => ({ user_id: user!.id, application_id: id, kind: e.kind, message: e.message }))
    );
  }

  return json({ application: data });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const { error: dbError } = await supabase!
    .from("applications")
    .delete()
    .eq("id", id)
    .eq("user_id", user!.id);

  if (dbError) return fail(dbError.message, 500);
  return json({ ok: true });
}
