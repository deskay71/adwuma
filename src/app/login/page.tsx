"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { Logo } from "@/components/app-shell";
import { api } from "@/lib/client";
import { Button, Input } from "@/components/ui";

/** The four-colour Google mark, drawn inline so no asset is needed. */
function GoogleMark() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41 35.4 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  );
}

const ERRORS: Record<string, string> = {
  oauth:
    "Google sign-in is not switched on yet. Enable the Google provider in the Supabase dashboard, then try again.",
  provider: "That sign-in provider is not supported.",
  next: "That redirect address is not allowed.",
  rate:
    "Supabase allows only two sign-in emails per hour. Use Google sign-in instead, or wait for the window to reset.",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const queryError = params.get("error");

  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setMessage("");
    try {
      await api("/api/auth/magic-link", {
        method: "POST",
        body: JSON.stringify({ email, next }),
      });
      setState("sent");
    } catch (err) {
      setState("error");
      const text = (err as Error).message;
      setMessage(
        /rate limit/i.test(text)
          ? ERRORS.rate
          : text || "Something went wrong. Try again in a moment."
      );
    }
  };

  const oauthHref = `/api/auth/oauth?provider=google${next ? `&next=${encodeURIComponent(next)}` : ""}`;

  if (state === "sent") {
    return (
      <div className="card mx-auto mt-10 max-w-md p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-ink">Check your inbox</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          We sent a sign-in link to <strong className="text-ink">{email}</strong>. Open it on this device
          to continue. The link works once and expires shortly.
        </p>
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          Supabase allows two sign-in emails per hour. Google sign-in has no such limit and is the
          faster route next time.
        </p>
        <a
          href={oauthHref}
          className="mt-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
        >
          <GoogleMark /> Continue with Google instead
        </a>
        <div>
          <button
            onClick={() => {
              setState("idle");
              setMessage("");
            }}
            className="mt-5 text-sm font-semibold text-brand-700 hover:underline cursor-pointer"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <a
        href={oauthHref}
        className="btn-outline flex w-full items-center justify-center gap-2.5"
        aria-label="Continue with Google"
      >
        <GoogleMark />
        Continue with Google
      </a>

      {queryError && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium leading-relaxed text-rose-700">
          {ERRORS[queryError] ?? "Sign-in failed. Please try again."}
        </p>
      )}

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs font-medium text-ink-soft">or use an email link</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={sendLink} className="card p-8">
        <h2 className="text-xl font-bold text-ink">Sign in with email</h2>
        <p className="mt-1.5 text-sm text-ink-soft">
          We&apos;ll email you a one-time link. Limited to two per hour.
        </p>

        <div className="mt-6">
          <label className="label" htmlFor="email">
            Email address
          </label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        {state === "error" && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium leading-relaxed text-rose-700">
            {message}
          </p>
        )}

        <Button type="submit" className="mt-5 w-full" loading={state === "sending"}>
          <Mail className="h-4 w-4" /> Email me a sign-in link
        </Button>

        <p className="mt-4 text-center text-xs leading-relaxed text-ink-soft">
          By continuing you agree to use Adwuma responsibly. Adwuma drafts and sends applications only
          from your own account, and you approve what leaves.
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <Link href="/" className="nav-link text-sm">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
        </div>
      </header>
      <main className="px-5 pb-20">
        <div className="mx-auto mt-6 max-w-md">
          <h1 className="text-center text-3xl font-bold tracking-tight text-ink">
            Welcome back
          </h1>
          <p className="mt-2 text-center text-sm text-ink-soft">
            Your pipeline is waiting.
          </p>
        </div>
        <Suspense fallback={<div className="mx-auto mt-10 max-w-md" />}>
          <LoginForm />
        </Suspense>
        <div className="mt-8 text-center">
          <Link href="/" className="text-xs font-medium text-brand-700 hover:underline">
            <ArrowRight className="mr-1 inline h-3 w-3" />
            Learn how Adwuma works
          </Link>
        </div>
      </main>
    </div>
  );
}
