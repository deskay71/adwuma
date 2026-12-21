"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { Logo } from "@/components/app-shell";
import { api } from "@/lib/client";
import { Button, Input } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: React.FormEvent) => {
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
      setMessage((err as Error).message);
    }
  };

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
    );
  }

  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-md p-8">
      <h2 className="text-xl font-bold text-ink">Sign in</h2>
      <p className="mt-1.5 text-sm text-ink-soft">
        No password. We&apos;ll email you a one-time link.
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
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {message}
        </p>
      )}

      <Button type="submit" className="mt-5 w-full" loading={state === "sending"}>
        <Mail className="h-4 w-4" /> Email me a sign-in link
      </Button>

      <p className="mt-4 text-center text-xs leading-relaxed text-ink-soft">
        By continuing you agree to use Adwuma responsibly. Adwuma drafts and sends applications only from
        your own account, and you approve what leaves.
      </p>
    </form>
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
