"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
  Send as SendIcon,
  Sparkles,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useProfile, api } from "@/lib/client";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  FullscreenLoader,
  Input,
  Textarea,
} from "@/components/ui";
import { cn, daysAgo, truncate } from "@/lib/utils";
import { STATUS_LABELS, STATUS_STYLES, SOURCE_LABELS } from "@/lib/constants";
import type { Application, ApplicationStatus } from "@/lib/types";

const STATUSES: ApplicationStatus[] = ["draft", "sent", "replied", "interview", "offer", "rejected", "archived"];

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { profile, settings } = useProfile();

  const [app, setApp] = useState<Application | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notes, setNotes] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [tone, setTone] = useState<"warm" | "direct" | "bold">("warm");
  const [kind, setKind] = useState<"application" | "followup">("application");
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ application: Application }>(`/api/applications/${id}`);
      setApp(data.application);
      setTo(data.application.email_to ?? "");
      setSubject(data.application.email_subject ?? "");
      setBody(data.application.email_body ?? "");
      setNotes(data.application.notes ?? "");
      setTone("warm");
      setKind("application");
      setDirty(false);
      const ev = await api<{ applications: any[] }>(`/api/applications?limit=1`).catch(() => null);
      void ev;
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!app) return;
    setSaving(true);
    try {
      const data = await api<{ application: Application }>(`/api/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ email_to: to, email_subject: subject, email_body: body, notes }),
      });
      setApp(data.application);
      setDirty(false);
      setToast("Saved.");
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (status: ApplicationStatus) => {
    if (!app) return;
    const data = await api<{ application: Application }>(`/api/applications/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    setApp(data.application);
    setToast(`Marked as ${STATUS_LABELS[status].toLowerCase()}.`);
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const data = await api<{ application: Application }>(`/api/applications/${id}/email`, {
        method: "POST",
        body: JSON.stringify({ tone, kind }),
      });
      setApp(data.application);
      setSubject(data.application.email_subject ?? "");
      setBody(data.application.email_body ?? "");
      setDirty(false);
      setToast(kind === "followup" ? "Follow-up written." : "Email rewritten.");
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setRegenerating(false);
    }
  };

  const send = async () => {
    if (!app) return;
    setSending(true);
    try {
      await save();
      const data = await api<{
        ok: boolean;
        reason?: string;
        message?: string;
        composeUrl?: string;
        application: Application;
      }>(`/api/applications/${id}/send`, { method: "POST" });

      if (data.ok) {
        setApp(data.application);
        setToast(`Sent to ${data.application.email_to}.`);
      } else if (data.composeUrl) {
        window.open(data.composeUrl, "_blank", "noopener");
        setToast(
          settings?.send_method === "smtp"
            ? "Direct send failed — opened Gmail instead. Mark it sent once it's gone."
            : "Opened Gmail with your email pre-filled. Mark it sent once it's gone."
        );
      } else {
        setToast(data.message ?? data.reason ?? "Could not send.");
      }
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const gmailUrl = useMemo(
    () =>
      `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`,
    [to, subject, body]
  );

  const copyBody = async () => {
    await navigator.clipboard.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading) return <AppShell active="/applications"><FullscreenLoader label="Loading application…" /></AppShell>;
  if (notFound || !app) {
    return (
      <AppShell active="/applications" title="Application">
        <EmptyState
          icon={<FileText className="h-8 w-8" />}
          title="Not found"
          body="This application may have been deleted."
          action={<Link href="/applications" className="btn-primary">Back to applications</Link>}
        />
      </AppShell>
    );
  }

  const job = app.job;
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const isSample = job?.source === "adwuma-board";

  return (
    <AppShell
      active="/applications"
      title={job?.title ?? "Application"}
      subtitle={job ? `${job.company}${job.location ? ` · ${job.location}` : ""}` : undefined}
      actions={
        <>
          {job?.url && (
            <a href={job.url} target="_blank" rel="noreferrer" className="btn-outline">
              <ExternalLink className="h-4 w-4" /> Posting
            </a>
          )}
          <Link href="/applications" className="btn-ghost">
            <ArrowLeft className="h-4 w-4" /> All applications
          </Link>
        </>
      }
    >
      {toast && (
        <div className="sticky top-2 z-20 mb-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-900 shadow-soft">
          {toast}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Email editor */}
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <Mail className="h-4 w-4 text-brand-600" /> Application email
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={app.status === "sent" ? "sky" : app.status === "offer" ? "green" : "slate"}>
                  <span className={cn("rounded-full px-1.5 py-0.5", STATUS_STYLES[app.status])}>
                    {STATUS_LABELS[app.status]}
                  </span>
                </Badge>
                {app.match_score != null && <Badge tone="brand">{app.match_score}% match</Badge>}
                <Badge tone="slate">{wordCount} words</Badge>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="To">
                <Input value={to} onChange={(e) => { setTo(e.target.value); setDirty(true); }} placeholder="careers@company.com" />
              </Field>
              <Field label="Subject">
                <Input value={subject} onChange={(e) => { setSubject(e.target.value); setDirty(true); }} />
              </Field>
            </div>

            <Field label="Body" className="mt-3">
              <Textarea
                rows={14}
                value={body}
                onChange={(e) => { setBody(e.target.value); setDirty(true); }}
                className="font-sans text-sm leading-relaxed"
              />
            </Field>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={save} loading={saving} disabled={!dirty}>
                <Check className="h-4 w-4" /> Save edits
              </Button>
              <Button variant="outline" onClick={copyBody}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <a href={gmailUrl} target="_blank" rel="noreferrer" className="btn-outline">
                <ExternalLink className="h-4 w-4" /> Open in Gmail
              </a>
              <Button onClick={send} loading={sending} disabled={!subject || !body}>
                <SendIcon className="h-4 w-4" />
                {settings?.send_method === "smtp" ? "Send now" : "Send via Gmail"}
              </Button>
            </div>

            {settings?.send_method !== "smtp" && (
              <p className="mt-3 rounded-lg bg-gold-100/70 px-3 py-2 text-xs text-gold-600">
                Sending opens Gmail with everything pre-filled — your CV can be attached in one click.
                Turn on direct sending in Settings if you&apos;d rather Adwuma send it for you.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Sparkles className="h-4 w-4 text-brand-600" /> Rewrite with Adwuma
            </h3>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <Field label="Tone">
                <select className="input w-40" value={tone} onChange={(e) => setTone(e.target.value as any)}>
                  <option value="warm">Warm</option>
                  <option value="direct">Direct</option>
                  <option value="bold">Bold</option>
                </select>
              </Field>
              <Field label="Version">
                <select className="input w-44" value={kind} onChange={(e) => setKind(e.target.value as any)}>
                  <option value="application">Fresh application</option>
                  <option value="followup">Follow-up nudge</option>
                </select>
              </Field>
              <Button variant="outline" onClick={regenerate} loading={regenerating}>
                <RefreshCw className="h-4 w-4" /> Rewrite
              </Button>
            </div>
            <p className="mt-3 text-xs text-ink-soft">
              Rewrites from your CV and this job&apos;s description. Your edits are overwritten.
            </p>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-bold text-ink">Status</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {STATUSES.map((status) => (
                <button
                  key={status}
                  onClick={() => setStatus(status)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                    app.status === status
                      ? "border-brand-500 bg-brand-900 text-white"
                      : "border-line bg-white text-ink-soft hover:border-brand-300 hover:text-brand-800"
                  )}
                >
                  {STATUS_LABELS[status]}
                </button>
              ))}
            </div>

            {app.status === "sent" && (
              <div className="mt-4 rounded-xl bg-paper p-3.5 text-xs text-ink-soft">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  <CalendarClock className="h-3.5 w-3.5 text-brand-600" /> Follow-up
                </p>
                <p className="mt-1.5">
                  {app.follow_up_due
                    ? `Due ${daysAgo(app.follow_up_due)}`
                    : "Not scheduled"}
                </p>
                <button
                  onClick={() => {
                    setKind("followup");
                    void regenerate();
                  }}
                  className="mt-2.5 text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                >
                  Write the follow-up →
                </button>
              </div>
            )}

            {app.status === "interview" && (
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3.5 text-xs text-amber-800">
                <Video className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Prep: re-read the posting, pick two results from your CV that map to their requirements,
                and have one question ready about the team.
              </div>
            )}
          </Card>

          {app.match_reasons?.length > 0 && (
            <Card className="p-5">
              <h3 className="text-sm font-bold text-ink">Why it matched</h3>
              <ul className="mt-3 space-y-2">
                {app.match_reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-xs text-ink-soft">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                    {reason}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="text-sm font-bold text-ink">About the role</h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone={job?.remote ? "green" : "sky"}>{job?.remote ? "Remote" : "On-site"}</Badge>
              {job?.employment_type && <Badge tone="slate">{job.employment_type}</Badge>}
              <span className="badge bg-slate-100 text-slate-700 ring-slate-200">
                {SOURCE_LABELS[job?.source ?? "manual"] ?? job?.source}
              </span>
              {job?.salary && <Badge tone="gold">{job.salary}</Badge>}
            </div>
            {job?.description && (
              <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-ink-soft">
                {truncate(job.description, 1400)}
              </p>
            )}
            {isSample && (
              <p className="mt-3 text-[11px] italic text-ink-soft">
                Sample listing from the built-in board.
              </p>
            )}
            {job?.tags && job.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {job.tags.slice(0, 8).map((tag) => (
                  <span key={tag} className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-ink-soft">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-ink">Notes</h3>
            <Textarea
              rows={4}
              value={notes}
              onChange={(e) => { setNotes(e.target.value); setDirty(true); }}
              placeholder="Contact name, referral, salary expectations, interview dates…"
              className="mt-3 text-xs"
            />
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-ink-soft">
              <span>Sent {app.sent_at ? daysAgo(app.sent_at) : "—"}</span>
              <span>·</span>
              <span>Replied {app.replied_at ? daysAgo(app.replied_at) : "—"}</span>
              <span>·</span>
              <span>Interview {app.interview_at ? daysAgo(app.interview_at) : "—"}</span>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <FileText className="h-4 w-4 text-brand-600" /> CV
            </h3>
            {profile?.cv_file_name ? (
              <p className="mt-2 text-xs text-ink-soft">
                <span className="font-semibold text-ink">{profile.cv_file_name}</span> will be attached
                automatically when you send.
              </p>
            ) : profile?.cv_text ? (
              <p className="mt-2 text-xs text-ink-soft">
                Your CV text is on file. Upload the file version to attach it automatically.
              </p>
            ) : (
              <p className="mt-2 text-xs text-ink-soft">
                No CV yet.{" "}
                <Link href="/settings" className="font-semibold text-brand-700 hover:underline">
                  Add one
                </Link>{" "}
                to attach it to every application.
              </p>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
