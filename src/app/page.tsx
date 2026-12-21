import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Inbox,
  MailCheck,
  MapPin,
  Send,
  Sparkles,
  Upload,
  Video,
} from "lucide-react";
import { Logo } from "@/components/app-shell";

const STEPS = [
  {
    icon: Upload,
    title: "Drop in your CV",
    body: "PDF, DOCX or plain text. Adwuma reads it, pulls out your skills, results and seniority — no forms to refill.",
  },
  {
    icon: Briefcase,
    title: "Say what kind of job you want",
    body: "Remote, on-site in Ghana, or hybrid. Add the roles and keywords you care about. Adwuma searches live boards for you.",
  },
  {
    icon: MailCheck,
    title: "Get emails that sound like you",
    body: "Every application is written from your actual results and the company's own words. No templates, no 'I hope this email finds you well'.",
  },
  {
    icon: Inbox,
    title: "Track every reply",
    body: "A dashboard shows what's sent, what needs a follow-up, and what's waiting on an interview. Nothing falls through the cracks.",
  },
];

const SAMPLE_EMAIL = `Hi Hubtel,

I saw Hubtel is hiring a Senior Frontend Engineer — and it lines up with the last 6 years of work in React and TypeScript.

In my most recent role I led the rebuild of a merchant dashboard used by 120,000 businesses. That's the kind of work I'd be doing at Hubtel — React, TypeScript, Tailwind.

I'm based in Accra (GMT), so I overlap cleanly with both West African and European hours. My portfolio is here: https://amaorth.csv

If this sounds like the profile you're after, I'd genuinely enjoy a short call — I'm free most afternoons.

Best,
Ama Serwaa`;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn-ghost btn-sm">
              Sign in
            </Link>
            <Link href="/login" className="btn-primary btn-sm">
              Get started <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                <Sparkles className="h-3.5 w-3.5" />
                Built for Ghana · Remote &amp; on-site
              </div>
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
                Your CV.
                <br />
                <span className="text-brand-700">A thousand applications.</span>
                <br />
                Zero copy-paste.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
                Adwuma is a job agent that reads your CV and portfolio, finds roles that actually fit,
                writes cold emails a human would be glad to receive, applies for you, and keeps track of
                every reply and interview.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/login" className="btn-primary px-5 py-3 text-base">
                  Upload your CV <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/login?demo=1" className="btn-outline px-5 py-3 text-base">
                  See a sample
                </Link>
              </div>
              <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4">
                {[
                  ["3", "live job sources"],
                  ["5 days", "auto follow-up"],
                  ["100%", "human-written tone"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="text-2xl font-bold text-brand-800">{value}</dt>
                    <dd className="mt-0.5 text-xs text-ink-soft">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative">
              <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-100 via-gold-100 to-brand-50 blur-2xl" />
              <div className="card relative overflow-hidden">
                <div className="flex items-center justify-between border-b border-line bg-brand-950 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-gold-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-[11px] font-medium text-brand-200/80">
                    application · Hubtel · match 92%
                  </span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap px-5 py-5 font-sans text-[13px] leading-relaxed text-ink">
                  {SAMPLE_EMAIL}
                </pre>
                <div className="flex flex-wrap items-center gap-2 border-t border-line bg-brand-50/50 px-5 py-3.5">
                  <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-200">
                    <Send className="h-3 w-3" /> Sent
                  </span>
                  <span className="badge bg-amber-50 text-amber-800 ring-amber-200">
                    <Video className="h-3 w-3" /> Interview · Tue 10:00
                  </span>
                  <span className="badge bg-sky-50 text-sky-700 ring-sky-200">
                    <MapPin className="h-3 w-3" /> On-site · Accra
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-cream">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-center text-3xl font-bold tracking-tight text-ink">
              How Adwuma works
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-sm text-ink-soft">
              Four steps between you and a full pipeline of applications — most of them while you sleep.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <div key={step.title} className="card relative p-5">
                  <span className="absolute right-4 top-4 text-4xl font-black text-brand-100">
                    {i + 1}
                  </span>
                  <div className="inline-flex rounded-xl bg-brand-900 p-2.5 text-gold-300">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-ink">
                Cold emails that don&apos;t read like cold emails
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Adwuma writes each note from two things: what the company actually said in its posting, and
                what you actually did in your career. The result is short, specific, and easy to reply to.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  "Opens with something real about the company — never a generic greeting",
                  "Maps your results to the requirements they listed",
                  "Under 140 words, plain text, no buzzwords",
                  "Always includes your portfolio and a low-pressure next step",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-ink">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                      <ArrowRight className="h-3 w-3" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card h-fit p-6">
              <h3 className="text-sm font-semibold text-ink">You&apos;re in control</h3>
              <div className="mt-4 space-y-3 text-sm text-ink-soft">
                <p>
                  <strong className="text-ink">Approve before anything sends.</strong> Adwuma drafts into
                  your dashboard; you send from Gmail with one click, or connect an app password and let it
                  send for you.
                </p>
                <p>
                  <strong className="text-ink">Follow-ups on autopilot.</strong> Five days after a send with
                  no reply, Adwuma surfaces it and writes a short nudge.
                </p>
                <p>
                  <strong className="text-ink">Your data stays yours.</strong> CVs live in your private
                  Supabase storage bucket and are never shared.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-brand-950">
          <div className="mx-auto max-w-6xl px-5 py-16 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Ready to let the agent work?
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-brand-100/70">
              Sign in with your email, upload your CV, and Adwuma will have your first shortlist within a
              minute.
            </p>
            <Link
              href="/login"
              className="btn-accent mt-6 px-6 py-3 text-base"
            >
              Start applying <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6">
          <Logo />
          <p className="text-xs text-ink-soft">
            Adwuma · an agent for people who&apos;d rather be working than job-hunting.
          </p>
        </div>
      </footer>
    </div>
  );
}
