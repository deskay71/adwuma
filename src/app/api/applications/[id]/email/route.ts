import { json, fail, requireUser, parseJson } from "@/lib/api";
import { buildComposeProfile } from "@/lib/agent";
import { composeEmail, polishWithLlm, type Tone } from "@/lib/email";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const body = await parseJson<{
    tone?: Tone;
    kind?: "application" | "followup";
    useLlm?: boolean;
  }>(req);

  const [{ data: profile }, { data: settings }, { data: application }] = await Promise.all([
    supabase!.from("profiles").select("*").eq("id", user!.id).single(),
    supabase!.from("settings").select("*").eq("user_id", user!.id).maybeSingle(),
    supabase!.from("applications").select("*, job:jobs(*)").eq("id", id).eq("user_id", user!.id).single(),
  ]);

  if (!application) return fail("Application not found.", 404);
  if (!profile) return fail("Profile not found.", 404);

  const tone = body?.tone ?? settings?.tone ?? "warm";
  const kind = body?.kind ?? "application";
  const composeProfile = buildComposeProfile(profile);

  let composed = composeEmail(composeProfile, application.job, {
    tone,
    kind,
    attachCv: Boolean(profile.cv_file_path),
  });

  if (body?.useLlm && (settings?.openai_key || process.env.OPENAI_API_KEY)) {
    try {
      composed = await polishWithLlm(
        composed,
        composeProfile,
        application.job,
        settings?.openai_key ?? process.env.OPENAI_API_KEY!
      );
    } catch (e) {
      return json({
        application,
        composed,
        warning: e instanceof Error ? e.message : "AI polish failed — used the draft instead.",
      });
    }
  }

  const { data: updated, error: dbError } = await supabase!
    .from("applications")
    .update({
      email_subject: composed.subject,
      email_body: composed.body,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user!.id)
    .select("*, job:jobs(*)")
    .single();

  if (dbError) return fail(dbError.message, 500);

  return json({ application: updated, composed });
}
