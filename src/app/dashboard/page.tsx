"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  CalendarClock,
  Inbox,
  Send,
  Sparkles,
  TrendingUp,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useProfile, useStats, useApplications, api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, FullscreenLoader, Stat } from "@/components/ui";
import { STATUS_STYLES, STATUS_LABELS } from "@/lib/constants";
import { cn, daysAgo } from "@/lib/utils";
import type { Application } from "@/lib/types";

export default function DashboardPage() {
  const { profile, loading: profileLoading } = useProfile();
  const { stats, loading: statsLoading, reload: reloadStats } = useStats();
  const { applications, loading: appsLoading, reload: reloadApps } = useApplications();
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<string | null>(null);

  const refresh = async () => {
    await Promise.all([reloadStats(), reloadApps()]);
  };

  const runAgent = async () => {
    setRunning(true);
    setRunResult(null);
    try {
      const result = await api<any>("/api/agent/run", {
        method: "POST",
        body: JSON.stringify({ autoSend: false }),
      });
      setRunResult(
        `Adwuma searched ${result.searched} roles, found ${result.matched} matches and drafted ${result.created} applications.`
      );
      await refresh();
    } catch (e) {
      setRunResult((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const needsAction = useMemo(() => {
    const now = Date.now();
    return applications.filter((app) => {
      if (app.status === "draft") return true;
      if (app.status === "sent" && app.follow_up_due && new Date(app.follow_up_due).getTime() <= now)
        return true;
      if (app.status === "interview" || app.status === "replied") return true;
      return false;
    });
  }, [applications]);

  const loading = profileLoading || statsLoading;

  return (
    <AppShell
      active="/dashboard"
      title={`Hello, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
      subtitle="Here is what your agent has been up to."
      actions={
        <>
          <Link href="/jobs" className="btn-outline">
            Browse jobs
          </Link>
          <Button onClick={runAgent} loading={running}>
            <Sparkles className="h-4 w-4" /> Run agent
          </Button>
        </>
      }
    >
      {loading ? (
        <FullscreenLoader label="Loading your pipeline…" />
      ) : (
        <div className="space-y-6">
          {runResult && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
              {runResult}
            </div>
          )}

          {!profile?.cv_text && (
            <Card className="flex flex-wrap items-center justify-between gap-4 border-gold-300 bg-gold-100/60 p-5">
              <div>
                <h3 className="text-sm font-bold text-ink">Add your CV to unlock matching</h3>
                <p className="mt-1 text-sm text-ink-soft">
                  Adwuma reads your CV to score roles and write emails in your voice.
                </p>
              </div>
              <Link href="/onboarding" className="btn-accent">
                Upload CV <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Applications" value={stats?.total ?? 0} icon={<Send className="h-5 w-5" />} hint={`${stats?.thisWeek ?? 0} this week`} />
            <Stat label="Replies" value={(stats?.replied ?? 0) + (stats?.interview ?? 0) + (stats?.offer ?? 0)} icon={<Inbox className="h-5 w-5" />} hint={`${stats?.responseRate ?? 0}% response rate`} />
            <Stat label="Interviews" value={stats?.interview ?? 0} icon={<Video className="h-5 w-5" />} hint="Scheduled or done" />
            <Stat label="Needs action" value={stats?.needsAction ?? 0} icon={<Bell className="h-5 w-5" />} hint="Drafts, follow-ups, replies" />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <TrendingUp className="h-4 w-4 text-brand-600" /> Last 7 days
                </h3>
                <span className="text-xs text-ink-soft">applications created</span>
              </div>
              <div className="mt-5 flex h-36 items-end gap-2">
                {(stats?.byDay ?? []).map((day) => {
                  const max = Math.max(1, ...(stats?.byDay ?? []).map((d) => d.count));
                  const height = (day.count / max) * 100;
                  return (
                    <div key={day.day} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-[11px] font-bold text-ink">{day.count || ""}</span>
                      <div className="flex h-24 w-full items-end rounded-lg bg-brand-50/70">
                        <div
                          className={cn(
                            "w-full rounded-lg transition-all",
                            day.count ? "bg-brand-500" : "bg-transparent"
                          )}
                          style={{ height: `${Math.max(height, day.count ? 6 : 0)}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-ink-soft">{day.day}</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-bold text-ink">Pipeline</h3>
              <div className="mt-4 space-y-3">
                {(["draft", "sent", "replied", "interview", "offer"] as const).map((status) => {
                  const count = (stats as any)?.[status] ?? 0;
                  const total = Math.max(1, stats?.total ?? 1);
                  return (
                    <div key={status}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-ink-soft">{STATUS_LABELS[status]}</span>
                        <span className="font-bold text-ink">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            status === "offer"
                              ? "bg-emerald-500"
                              : status === "interview"
                                ? "bg-amber-400"
                                : status === "replied"
                                  ? "bg-violet-400"
                                  : status === "sent"
                                    ? "bg-sky-400"
                                    : "bg-slate-300"
                          )}
                          style={{ width: `${(count / total) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link
                href="/applications"
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                View all applications <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">Needs your attention</h3>
              <Link href="/applications" className="text-xs font-semibold text-brand-700 hover:underline">
                Open pipeline
              </Link>
            </div>
            {appsLoading ? (
              <FullscreenLoader />
            ) : needsAction.length === 0 ? (
              <EmptyState
                icon={<Inbox className="h-8 w-8" />}
                title="Nothing waiting on you"
                body="Run the agent to draft applications, then send them from here."
                action={
                  <Button onClick={runAgent} loading={running}>
                    <Sparkles className="h-4 w-4" /> Run agent
                  </Button>
                }
              />
            ) : (
              <Card className="divide-y divide-line overflow-hidden">
                {needsAction.slice(0, 6).map((app) => (
                  <ActionRow key={app.id} app={app} />
                ))}
              </Card>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Briefcase,
                title: "Find jobs",
                body: "Search live boards and your sample board for roles that fit.",
                href: "/jobs",
                cta: "Search jobs",
              },
              {
                icon: Send,
                title: "Send applications",
                body: "Open a draft, edit it, and send straight from Gmail.",
                href: "/applications?status=draft",
                cta: "Open drafts",
              },
              {
                icon: CalendarClock,
                title: "Never miss a follow-up",
                body: "Adwuma flags anything silent for five days and writes the nudge.",
                href: "/applications?status=sent",
                cta: "Review sent",
              },
            ].map((card) => (
              <Link key={card.title} href={card.href}>
                <Card className="group h-full p-5 transition-shadow hover:shadow-lift">
                  <div className="flex items-center justify-between">
                    <div className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
                      <card.icon className="h-5 w-5" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <h4 className="mt-4 text-sm font-bold text-ink">{card.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{card.body}</p>
                  <p className="mt-3 text-xs font-semibold text-brand-700">{card.cta}</p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}

function ActionRow({ app }: { app: Application }) {
  const overdue =
    app.status === "sent" && app.follow_up_due && new Date(app.follow_up_due).getTime() <= Date.now();

  let label = "Draft — send it";
  if (app.status === "sent") label = overdue ? "Follow up — no reply yet" : "Sent — awaiting reply";
  if (app.status === "replied") label = "Reply — respond now";
  if (app.status === "interview") label = "Interview — prep & confirm";

  return (
    <Link href={`/applications/${app.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-brand-50/40">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">
          {app.job?.title ?? "Application"}
          <span className="font-normal text-ink-soft"> · {app.job?.company}</span>
        </p>
        <p className="mt-0.5 truncate text-xs text-ink-soft">{label}</p>
      </div>
      <div className="hidden text-right sm:block">
        <p className="text-xs font-medium text-ink">{daysAgo(app.last_action_at ?? app.created_at)}</p>
        {app.match_score != null && (
          <p className="text-[11px] text-ink-soft">{app.match_score}% match</p>
        )}
      </div>
      <Badge tone={overdue ? "amber" : app.status === "interview" ? "amber" : app.status === "replied" ? "violet" : "slate"}>
        <span className={cn("rounded-full px-1.5 py-0.5", STATUS_STYLES[app.status])}>{STATUS_LABELS[app.status]}</span>
      </Badge>
    </Link>
  );
}
