"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  FileText,
  Link2,
  Loader2,
  MapPin,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { api } from "@/lib/client";
import { Button, Card, Input, Textarea, Field, Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { JobType } from "@/lib/types";
import { GHANA_CITIES } from "@/lib/constants";

interface Analysis {
  name: string | null;
  headline: string | null;
  skills: string[];
  yearsExperience: number;
  achievements: string[];
  wordCount: number;
  suggestedKeywords: string[];
}

const JOB_TYPES: { value: JobType; label: string; hint: string; icon: typeof Briefcase }[] = [
  { value: "remote", label: "Remote", hint: "Work from anywhere", icon: MapPin },
  { value: "onsite", label: "On-site in Ghana", hint: "Accra, Kumasi, Tema…", icon: Briefcase },
  { value: "hybrid", label: "Hybrid", hint: "Best of both", icon: Sparkles },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // CV
  const [cvText, setCvText] = useState<string | null>(null);
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Profile
  const [fullName, setFullName] = useState("");
  const [headline, setHeadline] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [location, setLocation] = useState("Accra, Ghana");
  const [jobType, setJobType] = useState<JobType>("remote");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [years, setYears] = useState(0);

  const uploadFile = useCallback(async (file: File) => {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const data = await api<{ profile: any; analysis: Analysis }>("/api/cv", {
        method: "POST",
        body: form,
      });
      setCvText(data.profile.cv_text);
      setCvFileName(data.profile.cv_file_name);
      setAnalysis(data.analysis);
      setFullName((v) => v || data.profile.full_name || "");
      setHeadline((v) => v || data.profile.headline || "");
      setYears(data.profile.years_experience || 0);
      setKeywords(data.analysis.suggestedKeywords ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  const pasteText = useCallback(async (text: string) => {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ profile: any; analysis: Analysis }>("/api/cv", {
        method: "PUT",
        body: JSON.stringify({ text }),
      });
      setCvText(data.profile.cv_text);
      setCvFileName(null);
      setAnalysis(data.analysis);
      setFullName((v) => v || data.profile.full_name || "");
      setHeadline((v) => v || data.profile.headline || "");
      setYears(data.profile.years_experience || 0);
      setKeywords(data.analysis.suggestedKeywords ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          headline,
          portfolio_url: portfolioUrl,
          location,
          job_type: jobType,
          keywords,
          years_experience: years,
        }),
      });
      router.push("/dashboard");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const addKeyword = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    if (keywords.includes(clean)) return;
    if (keywords.length >= 8) return;
    setKeywords([...keywords, clean]);
  };

  const canContinue = step === 1 ? Boolean(cvText) : keywords.length > 0;

  return (
    <AppShell active="/onboarding" title="Set up your agent" subtitle="Two quick steps.">
      <div className="mb-8 flex items-center gap-2">
        {[1, 2].map((n) => (
          <div key={n} className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors",
                step >= n ? "bg-brand-900 text-white" : "bg-slate-200 text-ink-soft"
              )}
            >
              {step > n ? <Check className="h-4 w-4" /> : n}
            </span>
            <span className={cn("text-sm font-medium", step >= n ? "text-ink" : "text-ink-soft")}>
              {n === 1 ? "Your CV" : "What you want"}
            </span>
            {n === 1 && <span className="mx-1 h-px w-10 bg-line sm:w-20" />}
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {step === 1 && (
        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-bold text-ink">Upload your CV</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Adwuma reads it to learn your skills, results and seniority. It never leaves your private
            storage.
          </p>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void uploadFile(file);
            }}
            onClick={() => fileInput.current?.click()}
            className={cn(
              "mt-5 cursor-pointer rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              dragOver ? "border-brand-400 bg-brand-50" : "border-line bg-paper hover:border-brand-300"
            )}
          >
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadFile(file);
                e.target.value = "";
              }}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-900 text-gold-300">
              {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">
              Drag your CV here, or click to browse
            </p>
            <p className="mt-1 text-xs text-ink-soft">PDF, DOCX, TXT or MD · up to 8 MB</p>
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-ink-soft">
            <span className="h-px flex-1 bg-line" /> or paste the text <span className="h-px flex-1 bg-line" />
          </div>

          <PasteCv onPaste={pasteText} disabled={busy} hasCv={Boolean(cvText)} />

          {analysis && (
            <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <FileText className="h-4 w-4" /> {cvFileName ?? "Pasted CV"}
                </h3>
                <button
                  onClick={() => {
                    setAnalysis(null);
                    setCvText(null);
                    setCvFileName(null);
                  }}
                  className="text-xs font-semibold text-ink-soft hover:text-rose-600 cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Name</p>
                  <p className="mt-1 font-medium text-ink">{analysis.name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Headline</p>
                  <p className="mt-1 font-medium text-ink">{analysis.headline ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Experience</p>
                  <p className="mt-1 font-medium text-ink">
                    {analysis.yearsExperience > 0 ? `${analysis.yearsExperience} years` : "—"}
                  </p>
                </div>
              </div>
              {analysis.skills.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                    Skills found ({analysis.skills.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {analysis.skills.slice(0, 14).map((skill) => (
                      <Badge key={skill} tone="brand">
                        {skill}
                      </Badge>
                    ))}
                    {analysis.skills.length > 14 && (
                      <Badge tone="slate">+{analysis.skills.length - 14}</Badge>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button onClick={() => setStep(2)} disabled={!canContinue}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-ink">What kind of job are you looking for?</h2>
            <p className="mt-1 text-sm text-ink-soft">
              You can change this any time. Adwuma uses it to filter what it brings back.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {JOB_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setJobType(type.value)}
                  className={cn(
                    "rounded-2xl border-2 p-4 text-left transition-all cursor-pointer",
                    jobType === type.value
                      ? "border-brand-500 bg-brand-50 shadow-soft"
                      : "border-line bg-white hover:border-brand-200"
                  )}
                >
                  <type.icon
                    className={cn(
                      "h-5 w-5",
                      jobType === type.value ? "text-brand-700" : "text-ink-soft"
                    )}
                  />
                  <p className="mt-2.5 text-sm font-bold text-ink">{type.label}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{type.hint}</p>
                </button>
              ))}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Full name">
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ama Serwaa" />
              </Field>
              <Field label="Headline">
                <Input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Frontend Engineer"
                />
              </Field>
              <Field label="Location" hint="Used to judge time zones, on-site fit and salary context.">
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  list="ghana-cities"
                />
                <datalist id="ghana-cities">
                  {GHANA_CITIES.map((city) => (
                    <option key={city} value={`${city}, Ghana`} />
                  ))}
                </datalist>
              </Field>
              <Field label="Years of experience">
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={years || ""}
                  onChange={(e) => setYears(Number(e.target.value))}
                  placeholder="5"
                />
              </Field>
            </div>

            <Field
              label="Portfolio link"
              hint="LinkedIn, GitHub, personal site, Behance — anywhere a hiring manager can see your work."
              className="mt-4"
            >
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-soft" />
                <Input
                  className="pl-10"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://yourportfolio.com"
                />
              </div>
            </Field>

            <Field
              label="Roles & keywords to hunt for"
              hint="Press Enter or comma to add. These drive the search — be specific."
              className="mt-4"
            >
              <KeywordInput
                keywords={keywords}
                setKeywords={setKeywords}
                onAdd={addKeyword}
                suggestions={analysis?.skills?.filter((s) => !keywords.includes(s)).slice(0, 8) ?? []}
              />
            </Field>
          </Card>

          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={save} loading={busy} disabled={!canContinue}>
              Finish setup <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function PasteCv({
  onPaste,
  disabled,
  hasCv,
}: {
  onPaste: (text: string) => void;
  disabled: boolean;
  hasCv: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-ghost w-full"
        disabled={disabled}
      >
        Paste my CV text instead
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <Textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste the contents of your CV here…"
        className="font-mono text-xs"
      />
      <div className="mt-3 flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={text.trim().length < 40 || disabled || hasCv}
          onClick={() => {
            void onPaste(text);
            setOpen(false);
          }}
        >
          Use this text
        </Button>
      </div>
    </div>
  );
}

function KeywordInput({
  keywords,
  setKeywords,
  onAdd,
  suggestions,
}: {
  keywords: string[];
  setKeywords: (next: string[]) => void;
  onAdd: (value: string) => void;
  suggestions: string[];
}) {
  const [value, setValue] = useState("");

  const commit = () => {
    const parts = value.split(",").map((p) => p.trim()).filter(Boolean);
    parts.forEach(onAdd);
    setValue("");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white p-2">
        {keywords.map((keyword) => (
          <span
            key={keyword}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-900 px-2.5 py-1 text-xs font-medium text-white"
          >
            {keyword}
            <button
              type="button"
              onClick={() => setKeywords(keywords.filter((k) => k !== keyword))}
              className="text-brand-200 hover:text-white cursor-pointer"
              aria-label={`Remove ${keyword}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !value && keywords.length) {
              setKeywords(keywords.slice(0, -1));
            }
          }}
          onBlur={commit}
          placeholder={keywords.length ? "" : "e.g. Product Designer, React, Nursing"}
          className="min-w-[160px] flex-1 bg-transparent px-2 py-1 text-sm outline-none"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-soft">Suggested:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onAdd(s)}
              className="rounded-full border border-dashed border-brand-300 px-2.5 py-0.5 text-xs text-brand-700 hover:bg-brand-50 cursor-pointer"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
