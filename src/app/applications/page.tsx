"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Briefcase, Inbox, Search, Send, Sparkles, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useApplications, useProfile, api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, FullscreenLoader, Input, Tabs } from "@/components/ui";
import { cn, daysAgo, truncate } from "@/lib/utils";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/constants";
import type { Application, ApplicationStatus } from "@/lib/types";

const TABS = [
  { id: "all", label: "All" },
  { id: "draft", label: "Drafts" },
  { id: "sent", label: "Sent" },
  { id: "replied", label: "Replied" },
  { id: "interview", label: "Interviews" },
  { id: "offer", label: "Offers" },
  { id: "rejected", label: "Rejected" },
];

function ApplicationsInner() {
  const params = useSearchParams();
  const initialStatus = params.get("status") ?? "all";
  const [tab, setTab] = useState(initialStatus);
  const [q, setQ] = useState("");
  const { applications, loading, reload } = useApplications();
  const { profile } = useProfile();

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: applications.length };
    for (const app of applications) map[app.status] = (map[app.status] ?? 0) + 1;
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return applications.filter((app) => {
      if (tab !== "all" && app.status !== tab) return false;
      if (!query) return true;
      return `${app.job?.title ?? ""} ${app.job?.company ?? ""} ${app.email_to ?? ""}`
        .toLowerCase()
        .includes(query);
    });
  }, [applications, tab, q]);

  const setStatus = async (id: string, status: ApplicationStatus) => {
    await api(`/api/applications/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await reload();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this application? This cannot be undone.")) return;
    await api(`/api/applications/${id}`, { method: "DELETE" });
    await reload();
  };

  return (
    <AppShell
      active="/applications"
      title="Applications"
      subtitle="Everything Adwuma has drafted, sent and tracked."
      actions={
        <Link href="/jobs" className="btn-primary">
          <Sparkles className="h-4 w-4" /> Find more jobs
        </Link>
      }
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={TABS.map((t) => ({ ...t, count: counts[t.id] ?? 0 }))}
          active={tab}
          onChange={setTab}
        />
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-soft" />
          <Input
            className="pl-9"
            placeholder="Search title or company"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <FullscreenLoader label="Loading applications…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-8 w-8" />}
          title={applications.length === 0 ? "No applications yet" : "Nothing in this view"}
          body={
            applications.length === 0
              ? "Run the agent or draft an application from the jobs page."
              : "Try a different filter or search."
          }
          action={
            applications.length === 0 ? (
              <Link href="/jobs" className="btn-primary">
                <Send className="h-4 w-4" /> Go to jobs
              </Link>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[1fr_120px_110px_110px_120px] gap-3 border-b border-line bg-paper/60 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-soft md:grid">
            <span>Role</span>
            <span>Match</span>
            <span>Status</span>
            <span>Last action</span>
            <span className="text-right">Actions</span>
          </div>
          <div className="divide-y divide-line">
            {filtered.map((app) => (
              <Row
                key={app.id}
                app={app}
                onStatus={setStatus}
                onDelete={remove}
                hasCv={Boolean(profile?.cv_text)}
              />
            ))}
          </div>
        </Card>
      )}
    </AppShell>
  );
}

function Row({
  app,
  onStatus,
  onDelete,
  hasCv,
}: {
  app: Application;
  onStatus: (id: string, status: ApplicationStatus) => void;
  onDelete: (id: string) => void;
  hasCv: boolean;
}) {
  const [open, setOpen] = useState(false);
  const overdue =
    app.status === "sent" && app.follow_up_due && new Date(app.follow_up_due).getTime() <= Date.now();

  return (
    <div className="px-5 py-4 transition-colors hover:bg-brand-50/30">
      <div className="grid gap-3 md:grid-cols-[1fr_120px_110px_110px_120px] md:items-center">
        <div className="min-w-0">
          <Link
            href={`/applications/${app.id}`}
            className="block truncate text-sm font-semibold text-ink hover:text-brand-700"
          >
            {app.job?.title ?? "Application"}
          </Link>
          <p className="truncate text-xs text-ink-soft">
            {app.job?.company}
            {app.job?.location ? ` · ${app.job.location}` : ""}
            {app.email_to ? ` · ${app.email_to}` : ""}
          </p>
          {overdue && (
            <p className="mt-1 text-[11px] font-semibold text-amber-700">
              Follow-up due — no reply yet
            </p>
          )}
        </div>

        <div>
          {app.match_score != null ? (
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={cn(
                    "h-full rounded-full",
                    app.match_score >= 70 ? "bg-brand-500" : app.match_score >= 45 ? "bg-gold-400" : "bg-slate-300"
                  )}
                  style={{ width: `${app.match_score}%` }}
                />
              </div>
              <span className="text-xs font-bold text-ink">{app.match_score}%</span>
            </div>
          ) : (
            <span className="text-xs text-ink-soft">—</span>
          )}
        </div>

        <div>
          <select
            value={app.status}
            onChange={(e) => onStatus(app.id, e.target.value as ApplicationStatus)}
            className={cn(
              "cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset focus:outline-none",
              STATUS_STYLES[app.status]
            )}
          >
            {(Object.keys(STATUS_LABELS) as ApplicationStatus[]).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-ink-soft">{daysAgo(app.last_action_at ?? app.created_at)}</div>

        <div className="flex items-center gap-1.5 md:justify-end">
          <Link href={`/applications/${app.id}`} className="btn-ghost btn-sm">
            Open
          </Link>
          {app.status === "draft" && (
            <Link href={`/applications/${app.id}`} className="btn-primary btn-sm">
              Send
            </Link>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-white hover:text-ink cursor-pointer"
            aria-label="More"
          >
            <Briefcase className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(app.id)}
            className="rounded-lg p-1.5 text-ink-soft hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            aria-label="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-3 rounded-xl border border-line bg-paper/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Email preview</p>
          <p className="mt-2 text-sm font-semibold text-ink">{app.email_subject}</p>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-soft">
            {truncate(app.email_body ?? "", 600)}
          </pre>
          {!hasCv && (
            <p className="mt-3 text-[11px] text-amber-700">
              Add your CV in Settings to attach it automatically when sending.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<AppShell active="/applications"><FullscreenLoader label="Loading applications…" /></AppShell>}>
      <ApplicationsInner />
    </Suspense>
  );
}
