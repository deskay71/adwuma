import nodemailer from "nodemailer";

export interface Attachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export interface SendMailInput {
  from: string;
  appPassword: string;
  to: string;
  subject: string;
  text: string;
  attachments?: Attachment[];
}

const SMTP_HOST = "smtp.gmail.com";

export async function sendApplicationEmail(input: SendMailInput) {
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: 465,
    secure: true,
    auth: { user: input.from, pass: input.appPassword },
  });

  const info = await transporter.sendMail({
    from: input.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    attachments: input.attachments?.map((a) => ({
      filename: a.filename,
      content: a.content,
      contentType: a.contentType,
    })),
  });

  return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected };
}

export function smtpConfigHint(): string {
  return (
    "Use a Google App Password (https://myaccount.google.com/apppasswords). " +
    "It requires 2-Step Verification to be turned on for your Google account."
  );
}
