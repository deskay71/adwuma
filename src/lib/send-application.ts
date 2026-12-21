import type { Profile, Settings, Application, Job } from "./types";
import { guessRecipientEmail } from "./email";
import { sendApplicationEmail } from "./mailer";

export type SendOutcome =
  | { ok: true; to: string; messageId?: string }
  | { ok: false; reason: "not-smtp" | "missing-credentials" | "no-recipient" | "error"; message?: string };

export async function deliverApplicationEmail({
  supabase,
  profile,
  settings,
  application,
  job,
}: {
  supabase: any;
  profile: Profile;
  settings: Settings;
  application: Application;
  job: Job;
}): Promise<SendOutcome> {
  if (settings.send_method !== "smtp") {
    return { ok: false, reason: "not-smtp" };
  }
  if (!settings.gmail_address || !settings.gmail_app_password) {
    return { ok: false, reason: "missing-credentials" };
  }

  const to = application.email_to || guessRecipientEmail(job);
  if (!to) return { ok: false, reason: "no-recipient" };
  if (!application.email_subject || !application.email_body) {
    return { ok: false, reason: "error", message: "This application has no email drafted yet." };
  }

  let attachments: { filename: string; content: Buffer; contentType?: string }[] = [];
  if (profile.cv_file_path) {
    const { data, error } = await supabase.storage.from("cvs").download(profile.cv_file_path);
    if (data && !error) {
      attachments = [
        {
          filename: profile.cv_file_name ?? "CV.pdf",
          content: Buffer.from(await data.arrayBuffer()),
          contentType: data.type,
        },
      ];
    }
  }

  try {
    const result = await sendApplicationEmail({
      from: settings.gmail_address,
      appPassword: settings.gmail_app_password,
      to,
      subject: application.email_subject,
      text: application.email_body,
      attachments,
    });
    return { ok: true, to, messageId: result.messageId };
  } catch (e) {
    return {
      ok: false,
      reason: "error",
      message: e instanceof Error ? e.message : "Sending failed.",
    };
  }
}
