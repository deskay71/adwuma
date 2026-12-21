"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useProfile, api } from "@/lib/client";
import { Badge, Button, Card, EmptyState, Field, FullscreenLoader, Input, Textarea } from "@/components/ui";
import { cn, truncate } from "@/lib/utils";
import { SOURCE_LABELS, SOURCE_STYLES, JOB_TYPE_LABELS } from "@/lib/constants";
import type { JobType } from "@/lib/types";
import type { RawJob } from "@/lib/jobs";

interface MatchRow {
  job: RawJob;
  score: number;
  reasons: string[];
}

export default function JobsPage() {
  const { profile, settings } = useProfile();
  const [keywords, setKeywords] = useState("");
  const [jobType, setJobType] = useState<JobType>("remote");
  const [rows, setRows] = useState<MatchRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [drafting, setDrafting] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);

  useEffect(() => {
    if (profile) {
      setJobType(profile.job_type);
      if (!keywords) setKeywords((profile.keywords ?? []).join(", "));
    }
  }, [profile]);

  const search = useCallback(
    async (override?: { keywords?: string; jobType?: JobType }) => {
      const kw = (override?.keywords ?? keywords).split(",").map((k) => k.trim()).filter(Boolean);
      const jt = override?.jobType ?? jobType;
      setLoading(true);
      setErrors([]);
      try {
        const params = new URLSearchParams({
          keywords: kw.join(","),
          jobType: jt,
          limit: "80",
        });
        const data = await api<{ matches: MatchRow[]; errors: string[]; counts: Record<string, number> }>(
          `/api/jobs?${params}`
        );
        setRows(data.matches);
        setErrors(data.errors ?? []);
        setCounts(data.counts ?? {});
      } catch (e) {
        setErrors([(e as Error).message]);
        setRows([]);
      } finally {
        setLoading(false);
      }
    },
    [keywords, jobType]
  );

  useEffect(() => {
    if (profile?.cv_text || profile?.keywords?.length) {
      void search({ keywords: (profile.keywords ?? []).join(", "), jobType: profile.job_type });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const runAgent = async () => {
    setRunning(true);
    setNotice(null);
    try {
      const result = await api<any>("/api/agent/run", {
        method: "POST",
        body: JSON.stringify({ keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean), jobType, autoSend: false }),
      });
      setNotice(
        `Adwuma searched ${result.searched} roles, matched ${result.matched} and drafted ${result.created} applications${
          result.sent ? `, sent ${result.sent}` : ""
        }.`
      );
      await search();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const draft = async (job: RawJob) => {
    const key = `${job.source}:${job.externalId}`;
    setDrafting(key);
    try {
      const result = await api<{ application: any; alreadyExists: boolean }>("/api/applications", {
        method: "POST",
        body: JSON.stringify({ job }),
      });
      setApplied((prev) => new Set(prev).add(key));
      if (result.alreadyExists) {
        window.location.href = `/applications/${result.application.id}`;
      } else {
        window.location.href = `/applications/${result.application.id}`;
      }
    } catch (e) {
      setNotice((e as Error).message);
      setDrafting(null);
    }
  };

  const liveCount = Object.entries(counts)
    .filter(([source]) => source !== "adwuma-board")
    .reduce((total, [, count]) => total + count, 0);

  return (
    <AppShell
      active="/jobs"
      title="Find jobs"
      subtitle="Live roles plus a sample board, scored against your CV."
      actions={
        <>
          <Button variant="outline" onClick={() => setShowPaste(true)}>
            <Plus className="h-4 w-4" /> Paste a job
          </Button>
          <Button onClick={runAgent} loading={running}>
            <Sparkles className="h-4 w-4" /> Run agent
          </Button>
        </>
      }
    >
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <Field label="Roles & keywords" className="flex-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-soft" />
              <Input
                className="pl-10"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && search()}
                placeholder="Product Designer, React, Nursing…"
              />
            </div>
          </Field>
          <Field label="Work type">
            <select
              className="input w-full lg:w-48"
              value={jobType}
              onChange={(e) => {
                const next = e.target.value as JobType;
                setJobType(next);
                void search({ jobType: next });
              }}
            >
              {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((type) => (
                <option key={type} value={type}>
                  {JOB_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </Field>
          <Button onClick={() => search()} loading={loading} className="lg:mb-0">
            Search
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
          <span className="font-semibold text-ink">Sources:</span>
          {["remotive", "remoteok", "himalayas", "jobicy", "jsearch", "adwuma-board"].map((source) => (
            <span key={source} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", source === "adwuma-board" ? "bg-lime-500" : "bg-brand-400")} />
              {SOURCE_LABELS[source]}
              <span className="font-medium text-ink">{counts[source] ?? 0}</span>
            </span>
          ))}
          {liveCount === 0 && !loading && (
            <span className="text-amber-700">
              Live boards unreachable from this network — showing the sample board.
            </span>
          )}
        </div>
      </Card>

      {notice && (
        <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {notice}
        </div>
      )}

      {errors.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <span className="font-semibold">Some sources could not be reached.</span>
          <ul className="mt-1.5 space-y-1">
            {errors.slice(0, 3).map((message) => (
              <li key={message} className="break-words">
                {message}
              </li>
            ))}
          </ul>
          {errors.some((message) => message.startsWith("JSearch")) && (
            <p className="mt-2">
              JSearch needs its own key. Open{" "}
              <a href="/settings" className="font-semibold underline">
                Settings
              </a>{" "}
              and use Test JSearch connection to see the exact reason.
            </p>
          )}
        </div>
      )}

      <div className="mt-5 space-y-3">
        {loading ? (
          <FullscreenLoader label="Searching job boards…" />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-8 w-8" />}
            title="No matches yet"
            body="Try broader keywords, switch the work type, or paste a specific job description."
            action={
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => search()}>
                  Search again
                </Button>
                <Button onClick={() => setShowPaste(true)}>
                  <Plus className="h-4 w-4" /> Paste a job
                </Button>
              </div>
            }
          />
        ) : (
          rows.map((row) => (
            <JobCard
              key={`${row.job.source}:${row.job.externalId}`}
              row={row}
              drafting={drafting === `${row.job.source}:${row.job.externalId}`}
              onDraft={() => draft(row.job)}
            />
          ))
        )}
      </div>

      {showPaste && (
        <PasteJobModal
          onClose={() => setShowPaste(false)}
          onCreated={(app) => {
            setShowPaste(false);
            window.location.href = `/applications/${app.id}`;
          }}
        />
      )}
    </AppShell>
  );
}

function JobCard({
  row,
  drafting,
  onDraft,
}: {
  row: MatchRow;
  drafting: boolean;
  onDraft: () => void;
}) {
  const { job, score, reasons } = row;
  const sample = job.source === "adwuma-board";

  return (
    <Card className="p-5 transition-shadow hover:shadow-lift">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black",
                score >= 70 ? "bg-brand-900 text-gold-300" : "bg-brand-50 text-brand-700"
              )}
            >
              {job.company.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-ink">{job.title}</h3>
              <p className="text-sm text-ink-soft">
                {job.company}
                {job.location ? ` · ${job.location}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone={job.remote ? "green" : "sky"}>
              <MapPin className="h-3 w-3" /> {job.remote ? "Remote" : "On-site"}
            </Badge>
            {job.employmentType && <Badge tone="slate">{job.employmentType}</Badge>}
            <span className={cn("badge", SOURCE_STYLES[job.source] ?? SOURCE_STYLES.manual)}>
              {SOURCE_LABELS[job.source] ?? job.source}
            </span>
            {job.salary && <Badge tone="gold">{job.salary}</Badge>}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-ink-soft">{truncate(job.description, 260)}</p>

          {reasons.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {reasons.slice(0, 3).map((reason) => (
                <span
                  key={reason}
                  className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-800"
                >
                  {reason}
                </span>
              ))}
            </div>
          )}

          {sample && (
            <p className="mt-3 text-[11px] italic text-ink-soft">
              Sample listing — replace with a live posting by pasting a job.
            </p>
          )}
        </div>

        <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
          <div className="text-right">
            <p className="text-2xl font-black text-brand-800">{score}%</p>
            <p className="text-[11px] text-ink-soft">match</p>
          </div>
          <div className="flex gap-2">
            {job.url && (
              <a href={job.url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                <ExternalLink className="h-3.5 w-3.5" /> Posting
              </a>
            )}
            <Button size="sm" onClick={onDraft} loading={drafting}>
              <Send className="h-3.5 w-3.5" /> Draft application
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function PasteJobModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (app: any) => void;
}) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const job: RawJob = {
        externalId: `manual:${Date.now()}`,
        source: "manual",
        title: title.trim(),
        company: company.trim(),
        location: location.trim() || undefined,
        remote: /remote|anywhere|worldwide/i.test(`${title} ${location} ${description}`),
        url: url.trim(),
        description: description.trim(),
        tags: [],
        companyUrl: url.trim() || undefined,
      };
      const result = await api<{ application: any }>("/api/applications", {
        method: "POST",
        body: JSON.stringify({ job }),
      });
      onCreated(result.application);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-cream p-6 shadow-lift sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-ink">Paste a job</h3>
            <p className="mt-1 text-sm text-ink-soft">
              Have a specific role or company in mind? Paste it and Adwuma will write the email.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-soft hover:bg-brand-50 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Job title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product Designer" />
          </Field>
          <Field label="Company">
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Hubtel" />
          </Field>
          <Field label="Location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Accra, Ghana" />
          </Field>
          <Field label="Link to posting">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          </Field>
        </div>
        <Field label="Description" className="mt-4">
          <Textarea
            rows={9}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Paste the full job description here…"
            className="font-mono text-xs"
          />
        </Field>

        {error && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={busy} disabled={!title.trim() || !company.trim()}>
            <ArrowRight className="h-4 w-4" /> Draft email
          </Button>
        </div>
      </div>
    </div>
  );
}
