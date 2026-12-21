# Adwuma — your AI job-application agent

**Adwuma** (Akan for *work*) reads your CV, finds jobs that actually fit, writes cold emails a human
would be glad to receive, applies for you, and tracks every reply and interview from one dashboard.

Built for Ghana: remote roles worldwide, on-site roles in Accra, Kumasi, Tema and beyond, or hybrid.

---

## What it does

| Stage | What happens |
| --- | --- |
| **1. CV in** | Upload a PDF/DOCX or paste the text. Adwuma extracts your name, headline, skills, years of experience, achievements and education. |
| **2. You say what you want** | Remote, on-site in Ghana, or hybrid — plus the roles and keywords you care about, your portfolio link and location. |
| **3. Agent searches** | Live job boards (Remotive, RemoteOK, Himalayas, Jobicy, plus optional JSearch for on-site Ghana) and a built-in sample board, scored against your CV. |
| **4. Human emails** | Every application is a short story: the problem the role exists to solve, then a scenario from your past that solves it. No templates, no "I hope this email finds you well". |
| **5. Apply** | Open a pre-filled Gmail compose, or connect a Google app password and let Adwuma send directly with your CV attached. |
| **6. Track** | Dashboard shows applications, replies, interviews, offers and anything due for a follow-up. |

---

## Tech stack

- **Next.js 15** (App Router, React 19, TypeScript)
- **Tailwind CSS v4**
- **Supabase** — auth (Google OAuth, magic link as fallback), Postgres, private Storage bucket for CVs
- **nodemailer** — direct sending over Gmail SMTP (optional)
- **unpdf + mammoth** — PDF and DOCX text extraction
- **Vercel** — hosting

---

## Getting started

### 1. Create a Supabase project

https://supabase.com — create a project, then open **Settings → API** and copy:

- Project URL
- `anon` / `public` key
- `service_role` key (server-only)

Then run the schema migration. It is in `supabase/migrations/` — paste the SQL into the
Supabase SQL editor, or use the CLI:

```bash
npx supabase db push
```

The migration creates `profiles`, `settings`, `jobs`, `applications`, `events`, a
`handle_new_user()` trigger, row-level security, and a private `cvs` storage bucket.

### 2. Configure auth

Sign-in is **Google OAuth** by default. Supabase's built-in email limit is
**2 emails per hour**, so the magic-link flow is kept only as a fallback for
forgotten access.

**A. Enable Google sign-in**

1. In Google Cloud Console, create a project and an **OAuth consent screen**
   (External, with your email as a test user while it is unverified).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Add this authorised redirect URI:

   ```
   https://<your-project-ref>.supabase.co/auth/v1/callback
   ```

4. In Supabase, go to **Authentication → Providers → Google**, enable it, and
   paste the client ID and secret.

**B. Allow the redirect back to the app**

In **Authentication → URL Configuration** set:

- **Site URL**: `http://localhost:3000` (and later your production URL)
- **Redirect URLs**: `http://localhost:3000/**`, `https://*.vercel.app/**`

The app sends Supabase to `/api/auth/callback`, which exchanges the code and
sets the session cookie.

### 3. Run locally

```bash
cp .env.example .env.local   # fill in your keys
npm install
npm run dev
```

Open http://localhost:3000, continue with Google, and upload your CV.

#### Note on existing accounts

If you signed up earlier with a magic link, signing in with Google using the
same email address links the Google identity to that existing account, so your
profile, settings and applications are preserved.

### 4. Deploy

```bash
vercel --prod
```

Add the same three environment variables in the Vercel project settings, then update the
Supabase Site URL to your production domain.

---

## Environment variables

| Variable | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` + Vercel | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` + Vercel | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` + Vercel | Server-only. Never expose to the browser. |
| `NEXT_PUBLIC_APP_URL` | optional | Used for building links |
| `OPENAI_API_KEY` | optional | Enables an optional AI polish of drafts |

---

## Configuration inside the app

Everything below lives on the **Settings** page:

- **Send method** — *Open Gmail* (zero setup) or *Send directly* with a Google app password.
- **Daily cap** — how many new applications the agent may create per day (default 10).
- **Send automatically** — requires direct sending; otherwise Adwuma drafts and you approve.
- **Tone** — warm, direct or bold.
- **RapidAPI key** — unlocks live JSearch listings, including on-site Ghana roles. The app
  calls `https://jsearch.p.rapidapi.com/search-v2` with `query`, `page`, `num_pages`,
  `country` (`gh` for on-site, `us` for remote) and `date_posted` (`month`, widening to
  `all` when the recent window comes back empty). The thrown error carries the provider's
  response body, and **Test JSearch connection** in Settings shows that body server-side.

  A RapidAPI key alone is not enough: you also have to **subscribe** to the JSearch API.
  The free BASIC plan is 200 requests a month and needs no card. An unsubscribed key gets
  `403 {"message":"You are not subscribed to this API."}`, which is byte-identical to the
  answer for an invalid key. RapidAPI has retired `/search`, so there is no fallback URL.
- **AI polish** — optional rewrite of a draft for a more natural tone. Pick a provider, paste
  its key, and use **Test AI polish** to check it. OpenAI has no free tier; **Groq**,
  **Google Gemini** and **OpenRouter** all have standing free tiers, need no card, and speak
  the same `/chat/completions` format, so the polish step runs for free.

### Job sources

| Source | Key | Coverage |
| --- | --- | --- |
| Remotive | none | Remote, full objects |
| RemoteOK | none | Remote, newest ~100 |
| Himalayas | none | Remote, searchable by keyword, country, seniority, employment type and timezone |
| Jobicy | none | Remote, aggregates 50+ boards, rolling 7-day window |
| JSearch | RapidAPI (free BASIC plan) | On-site Ghana and most other countries |
| Sample board | none | 14 curated Ghana roles, always available |

Himalayas requires the `applicationLink` to be used unchanged for Apply and the source to be
credited; Jobicy asks to be credited and for application buttons to point at the job URL in
its feed. Both are credited in the UI.

---

## How the emails read

Every application follows the shape of the cold-email samples the format was taken from:
**observation, bridge, positioning, proof, ask**.

```
Subject:  The execution gap in the {role} role at {company}

Hi {Name},

{The problem the role exists to solve, in the company's own words. One line on why
it is hard. One question aimed at the recipient.}

This is where I come in.

I am a {headline}. My focus spans {skills}. I have spent {N} years doing this kind
of work, and I work as an embedded part of the team, so {company} gets the result
without adding headcount.

At my last job I {achievement with real numbers}. I also {second achievement}.
My experience covers {matched skills}. My portfolio at {url} shows the work.

Would you be open to a quick chat about how I can support {company}?

Warm regards,
{Name}
```

Notes on the shape:

- **The opening is a question, not a pitch.** It states what the hire is there to do,
  taken from the posting: *"someone needs to own the merchant dashboard used by
  400,000+ businesses."* It then asks how that is playing out on the recipient's team.
- **The proof is specific.** The two CV achievements that overlap the role the most are
  ranked by keyword match and quoted with their numbers. When nothing matches, the
  composer says so instead of overclaiming.
- **The subject is a concept**, in the style of the samples, but it names the role and
  company so the recipient is never guessing what the mail is.
- **On-site roles carry one extra line** saying you are in Accra and need no relocation.
  Remote mail stays as short as the samples.
- Follow-ups keep the same shape, open with *"I wanted to follow up on the note I sent
  5 days ago"*, and close on a persistence note.

Two rules are enforced in code and checked by `npm run voice` across 120 generated
emails:

- **No em dashes or en dashes.** Commas and full stops only.
- **No generic filler.** A blocklist covers *passionate, dynamic, results-driven,
  hard-working, self-starter, leverage, utilize, synergy, world-class, cutting-edge,
  fast-paced, mission-driven, renowned, leading, perfect fit, ideal candidate, proven
  track record, move the needle, excited to, I believe, I think, just, really, very,
  actually, opportunity* and more, with concrete replacements where one exists
  (*leverage* becomes *use*, *move the needle* becomes *change the numbers*).

## How the agent works

`POST /api/agent/run`:

1. Loads your profile, settings and CV analysis.
2. Searches every configured provider in parallel (`Promise.allSettled`), de-duplicates and
   scores each role against your keywords, skills, preferred work type and recency.
3. Filters to matches at or above the minimum score, skipping roles you already applied to.
4. Respects your daily cap.
5. Writes a unique email for each role and saves it as a **draft** application.
6. If you enabled automatic sending, delivers it and marks it sent.

Follow-ups are surfaced automatically: anything sent five days ago with no reply lands in
**Needs your action** on the dashboard, and the detail page can write the nudge in one click.

---

## Project layout

```
src/
  app/                 routes (landing, login, onboarding, dashboard, jobs, applications, settings)
  app/api/             route handlers (auth, profile, cv, jobs, agent, applications, stats)
  components/          app shell + UI primitives
  lib/
    cv.ts              CV parsing and analysis
    jobs.ts            job providers + sample board + aggregation
    match.ts           CV ↔ job scoring
    email.ts           the human email composer
    agent.ts           search → score → draft pipeline
    mailer.ts          Gmail SMTP delivery
    send-application.ts
  middleware.ts        session refresh + route protection
supabase/migrations/   database schema
scripts/smoke.ts       offline logic smoke test (npm run smoke)
```

---

## Scripts

```bash
npm run dev       # start the dev server
npm run build     # production build
npm run typecheck # tsc --noEmit
npm run smoke     # exercise the CV analyser, matcher and email composer offline
npm run voice     # sweep 120 emails for banned filler and em dashes
```
