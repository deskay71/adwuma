"use client";

import { useCallback, useRef, useState } from "react";
import {
  Bot,
  Check,
  FileText,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useProfile, api, clearProfileCache } from "@/lib/client";
import {
  Badge,
  Button,
  Card,
  Field,
  FullscreenLoader,
  Input,
  Select,
  Textarea,
  Toggle,
} from "@/components/ui";
import type { JobType, SendMethod } from "@/lib/types";
import { JOB_TYPE_LABELS } from "@/lib/types";
import { LLM_PROVIDERS, llmProviderById, type LlmProviderId } from "@/lib/llm";
import { GHANA_CITIES, DAILY_CAP_OPTIONS } from "@/lib/constants";

export default function SettingsPage() {
  const { profile, settings, loading, reload, setProfile, setSettings } = useProfile();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [testingRapidApi, setTestingRapidApi] = useState(false);
  const [rapidApiResult, setRapidApiResult] = useState<{
    ok: boolean;
    status: number;
    endpoint: string;
    jobs: number | null;
    body: string;
  } | null>(null);
  const [testingLlm, setTestingLlm] = useState(false);
  const [llmResult, setLlmResult] = useState<{
    ok: boolean;
    status: number;
    provider: string;
    model: string;
    reply: string | null;
    body: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeProvider = llmProviderById(settings?.llm_provider);
  const llmHint = `${activeProvider.note} Get a key at ${activeProvider.signupUrl}.`;
  const llmProviderLabel = (id: string) => llmProviderById(id).label;

  const saveProfile = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
      setError("");
      try {
        const data = await api<{ profile: any }>("/api/profile", {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setProfile(data.profile);
        clearProfileCache();
        await reload();
        setToast("Profile saved.");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [setProfile, reload]
  );

  const saveSettings = useCallback(
    async (payload: Record<string, unknown>) => {
      setBusy(true);
      setError("");
      try {
        const data = await api<{ settings: any }>("/api/settings", {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setSettings(data.settings);
        setToast("Settings saved.");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [setSettings]
  );

  const testRapidApi = async () => {
    setTestingRapidApi(true);
    setRapidApiResult(null);
    setError("");
    try {
      const data = await api<{
        ok: boolean;
        status: number;
        endpoint: string;
        jobs: number | null;
        body: string;
      }>("/api/settings/test-rapidapi", { method: "POST" });
      setRapidApiResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTestingRapidApi(false);
    }
  };

  const testLlm = async () => {
    setTestingLlm(true);
    setLlmResult(null);
    setError("");
    try {
      const data = await api<{
        ok: boolean;
        status: number;
        provider: string;
        model: string;
        reply: string | null;
        body: string;
      }>("/api/settings/test-llm", { method: "POST" });
      setLlmResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTestingLlm(false);
    }
  };

  const uploadCv = async (file: File) => {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      await api("/api/cv", { method: "POST", body: form });
      clearProfileCache();
      await reload();
      setToast("CV updated.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removeCv = async () => {
    if (!window.confirm("Remove your CV from Adwuma?")) return;
    setBusy(true);
    try {
      await api("/api/cv", { method: "DELETE" });
      clearProfileCache();
      await reload();
      setToast("CV removed.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <AppShell active="/settings"><FullscreenLoader /></AppShell>;
  if (!profile) return null;

  const masked = (value: string | null) => (value && value.includes("•") ? value : null);

  return (
    <AppShell active="/settings" title="Settings" subtitle="Your profile, CV and how Adwuma sends.">
      {toast && (
        <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Profile */}
        <Card className="p-6">
          <h3 className="text-sm font-bold text-ink">Profile</h3>
          <p className="mt-1 text-xs text-ink-soft">
            Used to write your emails and judge which roles fit.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <Input
                defaultValue={profile.full_name ?? ""}
                onBlur={(e) => e.target.value !== (profile.full_name ?? "") && saveProfile({ full_name: e.target.value })}
              />
            </Field>
            <Field label="Headline">
              <Input
                defaultValue={profile.headline ?? ""}
                placeholder="Senior Frontend Engineer"
                onBlur={(e) => e.target.value !== (profile.headline ?? "") && saveProfile({ headline: e.target.value })}
              />
            </Field>
            <Field label="Location">
              <Input
                defaultValue={profile.location}
                list="settings-cities"
                onBlur={(e) => e.target.value !== profile.location && saveProfile({ location: e.target.value })}
              />
              <datalist id="settings-cities">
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
                defaultValue={profile.years_experience || ""}
                onBlur={(e) =>
                  Number(e.target.value) !== profile.years_experience &&
                  saveProfile({ years_experience: Number(e.target.value) })
                }
              />
            </Field>
          </div>

          <Field label="Portfolio link" className="mt-4">
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-soft" />
              <Input
                className="pl-10"
                defaultValue={profile.portfolio_url ?? ""}
                placeholder="https://yourportfolio.com"
                onBlur={(e) =>
                  e.target.value !== (profile.portfolio_url ?? "") && saveProfile({ portfolio_url: e.target.value })
                }
              />
            </div>
          </Field>

          <Field label="Work type" className="mt-4">
            <Select
              value={profile.job_type}
              onChange={(e) => saveProfile({ job_type: e.target.value as JobType })}
            >
              {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((type) => (
                <option key={type} value={type}>
                  {JOB_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Keywords" className="mt-4" hint="Comma separated. Drives the job search.">
            <Textarea
              rows={2}
              defaultValue={(profile.keywords ?? []).join(", ")}
              onBlur={(e) => {
                const next = e.target.value.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 12);
                if (next.join(",") !== (profile.keywords ?? []).join(",")) saveProfile({ keywords: next });
              }}
            />
          </Field>
        </Card>

        {/* CV */}
        <Card className="p-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
            <FileText className="h-4 w-4 text-brand-600" /> Your CV
          </h3>
          <p className="mt-1 text-xs text-ink-soft">
            Stored in your private Supabase bucket and attached to applications when you send.
          </p>

          <div className="mt-5 rounded-2xl border border-line bg-paper p-4">
            {profile.cv_file_name || profile.cv_text ? (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {profile.cv_file_name ?? "Pasted CV text"}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {profile.cv_text ? `${profile.cv_text.split(/\s+/).length} words` : "File on file"}
                    {profile.cv_file_path ? " · attached automatically" : " · text only"}
                  </p>
                </div>
                <button
                  onClick={removeCv}
                  className="rounded-lg p-1.5 text-ink-soft hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  aria-label="Remove CV"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">No CV yet.</p>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadCv(file);
              e.target.value = "";
            }}
          />
          <Button variant="outline" className="mt-4" onClick={() => fileRef.current?.click()} loading={busy}>
            <Upload className="h-4 w-4" /> {profile.cv_text ? "Replace CV" : "Upload CV"}
          </Button>
          <p className="mt-2 text-[11px] text-ink-soft">PDF, DOCX, TXT or MD · up to 8 MB</p>
        </Card>

        {/* Sending */}
        <Card className="p-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Mail className="h-4 w-4 text-brand-600" /> Sending
          </h3>
          <p className="mt-1 text-xs text-ink-soft">
            Choose whether Adwuma sends for you, or hands you a pre-filled Gmail.
          </p>

          <Field label="Method" className="mt-5">
            <Select
              value={settings?.send_method ?? "gmail-compose"}
              onChange={(e) => saveSettings({ send_method: e.target.value as SendMethod })}
            >
              <option value="gmail-compose">Open Gmail (no setup)</option>
              <option value="smtp">Send directly (Gmail app password)</option>
            </Select>
          </Field>

          {settings?.send_method === "smtp" ? (
            <div className="mt-4 space-y-4">
              <Field label="Gmail address">
                <Input
                  type="email"
                  defaultValue={settings.gmail_address ?? ""}
                  placeholder="you@gmail.com"
                  onBlur={(e) =>
                    e.target.value !== (settings.gmail_address ?? "") &&
                    saveSettings({ gmail_address: e.target.value })
                  }
                />
              </Field>
              <Field label="App password" hint="Use a Google App Password (myaccount.google.com/apppasswords). It requires 2-Step Verification on your Google account.">
                <Input
                  type="password"
                  defaultValue={""}
                  placeholder={settings.gmail_app_password ? "••••••••••••" : "16-character app password"}
                  onBlur={(e) => {
                    if (e.target.value && e.target.value !== "••••••••••••") {
                      saveSettings({ gmail_app_password: e.target.value });
                    }
                  }}
                />
              </Field>
              <div className="rounded-xl bg-gold-100/70 px-3.5 py-3 text-xs leading-relaxed text-gold-600">
                App passwords require 2-Step Verification on your Google account. Adwuma stores the
                password in your own Supabase project and uses it only to send mail you approve.
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-brand-50 px-3.5 py-3 text-xs leading-relaxed text-brand-900">
              Every send opens a Gmail compose window with the recipient, subject and body already
              filled. Attach your CV, hit send, then mark the application as sent.
            </div>
          )}
        </Card>

        {/* Agent */}
        <Card className="p-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Bot className="h-4 w-4 text-brand-600" /> Agent
          </h3>
          <p className="mt-1 text-xs text-ink-soft">How Adwuma behaves when it runs.</p>

          <div className="mt-5 space-y-5">
            <Field label="Daily application cap">
              <Select
                value={String(settings?.daily_cap ?? 10)}
                onChange={(e) => saveSettings({ daily_cap: Number(e.target.value) })}
              >
                {DAILY_CAP_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n} per day
                  </option>
                ))}
              </Select>
            </Field>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-ink">Send automatically</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Requires direct sending. Otherwise Adwuma drafts and you approve.
                </p>
              </div>
              <Toggle
                checked={Boolean(settings?.auto_apply)}
                onChange={(v) => saveSettings({ auto_apply: v })}
              />
            </div>

            <Field label="Email tone">
              <Select
                value={settings?.tone ?? "warm"}
                onChange={(e) => saveSettings({ tone: e.target.value })}
              >
                <option value="warm">Warm — friendly, human</option>
                <option value="direct">Direct — short, no fluff</option>
                <option value="bold">Bold — confident, punchy</option>
              </Select>
            </Field>
          </div>
        </Card>

        {/* Integrations */}
        <Card className="p-6 lg:col-span-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
            <KeyRound className="h-4 w-4 text-brand-600" /> Integrations
          </h3>
          <p className="mt-1 text-xs text-ink-soft">
            Optional. Stored in your own Supabase project, never sent anywhere else.
          </p>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Field
              label="RapidAPI key (JSearch)"
              hint="Unlocks live on-site Ghana listings and more countries. A key is not enough: subscribe to the free BASIC plan at rapidapi.com/jsearch, or every call returns 403."
            >
              <Input
                type="password"
                placeholder={settings?.rapidapi_key ? "••••••••••••" : "Paste your RapidAPI key"}
                onBlur={(e) => {
                  if (e.target.value && e.target.value !== "••••••••••••") {
                    saveSettings({ rapidapi_key: e.target.value });
                    setRapidApiResult(null);
                  }
                }}
              />
            </Field>
            <Field
              label="AI polish provider"
              hint="Rewrites drafts for a more natural tone. Groq, Gemini and OpenRouter all have free tiers and need no card."
            >
              <Select
                value={settings?.llm_provider ?? "groq"}
                onChange={(e) => {
                  saveSettings({ llm_provider: e.target.value as LlmProviderId });
                  setLlmResult(null);
                }}
              >
                {LLM_PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {/* AI polish key + model, with a live check. */}
          <div className="mt-5 rounded-lg border border-line bg-paper-soft p-4">
            <div className="grid gap-4 lg:grid-cols-[1fr_180px_auto] lg:items-end">
              <Field label="AI polish key" hint={llmHint}>
                <Input
                  type="password"
                  placeholder="Paste the provider API key"
                  onBlur={(e) => {
                    if (e.target.value && e.target.value !== "••••••••••••") {
                      saveSettings({ llm_api_key: e.target.value });
                      setLlmResult(null);
                    }
                  }}
                />
              </Field>
              <Field label="Model" hint="Optional. Blank uses the provider default.">
                <Input
                  placeholder={activeProvider.defaultModel}
                  defaultValue={settings?.llm_model ?? ""}
                  onBlur={(e) => {
                    const value = e.target.value.trim();
                    if (value !== (settings?.llm_model ?? "")) {
                      saveSettings({ llm_model: value || null });
                      setLlmResult(null);
                    }
                  }}
                />
              </Field>
              <Button variant="outline" onClick={testLlm} disabled={testingLlm}>
                {testingLlm ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Testing…
                  </>
                ) : (
                  "Test AI polish"
                )}
              </Button>
            </div>

            {llmResult && (
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={llmResult.ok ? "green" : "rose"}>
                    {llmResult.ok ? "Working" : "Failed"}
                  </Badge>
                  <span className="font-medium text-ink">
                    {llmProviderLabel(llmResult.provider)} · {llmResult.model}
                    {llmResult.status ? ` · HTTP ${llmResult.status}` : ""}
                  </span>
                  {llmResult.reply && <span className="text-ink-soft">“{llmResult.reply}”</span>}
                </div>
                {llmResult.body && (
                  <p className="whitespace-pre-wrap break-words rounded border border-line bg-white p-2 font-mono text-[11px] text-ink-soft">
                    {llmResult.body}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Live check of the stored RapidAPI key. */}
          <div className="mt-5 rounded-lg border border-line bg-paper-soft p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" onClick={testRapidApi} disabled={testingRapidApi}>
                {testingRapidApi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Testing JSearch…
                  </>
                ) : (
                  "Test JSearch connection"
                )}
              </Button>
              <p className="text-xs text-ink-soft">
                Calls the saved key against JSearch and shows the provider&apos;s own response.
              </p>
            </div>

            {rapidApiResult && (
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <Badge tone={rapidApiResult.ok ? "green" : "rose"}>
                    {rapidApiResult.ok ? "Working" : "Failed"}
                  </Badge>
                  <span className="font-medium text-ink">
                    HTTP {rapidApiResult.status}
                    {rapidApiResult.jobs !== null && ` · ${rapidApiResult.jobs} listings returned`}
                  </span>
                </div>
                {!rapidApiResult.ok && (
                  <p className="whitespace-pre-wrap break-words rounded border border-line bg-white p-2 font-mono text-[11px] text-ink-soft">
                    {rapidApiResult.body}
                  </p>
                )}
                {!rapidApiResult.ok && rapidApiResult.status === 403 && (
                  <p className="text-ink-soft">
                    A 403 means RapidAPI rejected the key itself. Open{" "}
                    <span className="font-medium text-ink">rapidapi.com</span>, go to the JSearch
                    pricing page, and check that your plan is subscribed and the key belongs to it.
                    Endpoints on an unsubscribed plan return 403, not 404.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
            <Badge tone="brand">
              <Check className="h-3 w-3" /> {profile.cv_text ? "CV connected" : "No CV"}
            </Badge>
            <Badge tone={settings?.send_method === "smtp" ? "green" : "slate"}>
              {settings?.send_method === "smtp" ? "Direct sending on" : "Gmail compose mode"}
            </Badge>
            <Badge tone="slate">{profile.keywords?.length ?? 0} keywords</Badge>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
