import { stripHtml, truncate, normalizeText } from "./utils";

export interface RawJob {
  externalId: string;
  source: string;
  title: string;
  company: string;
  companyUrl?: string;
  location?: string;
  country?: string;
  remote: boolean;
  employmentType?: string;
  url: string;
  description: string;
  salary?: string;
  tags: string[];
  postedAt?: string;
}

export interface JobSearchOptions {
  keywords: string[];
  jobType: "remote" | "onsite" | "hybrid";
  limit?: number;
  rapidApiKey?: string | null;
  /** Include the built-in sample board. Defaults to true. */
  includeSample?: boolean;
  signal?: AbortSignal;
}

const UA = { "User-Agent": "Mozilla/5.0 (compatible; Adwuma/1.0; +https://adwuma.vercel.app)" };

/* ------------------------------------------------------------------ */
/* Providers                                                           */
/* ------------------------------------------------------------------ */

async function searchRemotive(options: JobSearchOptions): Promise<RawJob[]> {
  const url = "https://remotive.com/api/remote-jobs?limit=200";
  const res = await fetch(url, { headers: UA, signal: options.signal, next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`Remotive responded ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.map((j: any, i: number): RawJob => {
    const tags: string[] = Array.isArray(j.tags) ? j.tags.map(String) : [];
    return {
      externalId: `remotive:${j.id ?? i}`,
      source: "remotive",
      title: stripHtml(String(j.title ?? "")).trim(),
      company: stripHtml(String(j.company_name ?? j.company ?? "Unknown")).trim(),
      companyUrl: j.company_url ?? undefined,
      location: j.candidate_location_required ?? undefined,
      country: "Worldwide",
      remote: true,
      employmentType: j.job_type ?? undefined,
      url: j.url ?? `https://remotive.com/remote-jobs/${j.id ?? i}`,
      description: truncate(stripHtml(String(j.description ?? "")), 4000),
      salary: j.salary ?? undefined,
      tags,
      postedAt: j.publication_date ?? j.date ?? undefined,
    };
  });
}

async function searchRemoteOk(options: JobSearchOptions): Promise<RawJob[]> {
  const res = await fetch("https://remoteok.com/api", {
    headers: UA,
    signal: options.signal,
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`RemoteOK responded ${res.status}`);
  const data = await res.json();
  const jobs = Array.isArray(data) ? data : Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs
    .filter((j: any) => j && j.company && j.position)
    .map((j: any, i: number): RawJob => {
      const tags: string[] = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const location = stripHtml(String(j.location ?? "")).trim();
      return {
        externalId: `remoteok:${j.id ?? i}`,
        source: "remoteok",
        title: stripHtml(String(j.position ?? "")).trim(),
        company: stripHtml(String(j.company ?? "")).trim(),
        companyUrl: j.url ? `https://${stripHtml(String(j.company ?? "")).toLowerCase().replace(/[^a-z0-9]+/g, "")}.com` : undefined,
        location: location || "Worldwide",
        country: "Worldwide",
        remote: true,
        employmentType: j.job_type ?? undefined,
        url: j.url ?? `https://remoteok.com/remote-jobs/${j.id ?? i}`,
        description: truncate(stripHtml(String(j.description ?? "")), 4000),
        salary: j.salary ?? undefined,
        tags,
        postedAt: j.date ?? undefined,
      };
    });
}

/* ------------------------------------------------------------------ */
/* Himalayas — free remote jobs, no key, no sign-up                    */
/* ------------------------------------------------------------------ */

export function parseHimalayasJob(j: any, i: number): RawJob {
  const restrictions: string[] = Array.isArray(j.locationRestrictions)
    ? j.locationRestrictions.map(String)
    : [];
  const salary =
    j.minSalary != null || j.maxSalary != null
      ? [
          String(j.minSalary ?? "?"),
          String(j.maxSalary ?? "?"),
          j.currency ? String(j.currency) : "",
          j.salaryPeriod && j.salaryPeriod !== "annual" ? String(j.salaryPeriod) : "",
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  return {
    externalId: `himalayas:${j.guid ?? j.id ?? i}`,
    source: "himalayas",
    title: String(j.title ?? "").trim(),
    company: String(j.companyName ?? "Unknown").trim(),
    location: restrictions.length ? restrictions.join(", ") : "Worldwide",
    country: restrictions.length ? restrictions.join(", ") : "Worldwide",
    remote: true,
    employmentType: j.employmentType ?? undefined,
    // Himalayas' terms require the applicationLink to be used unchanged.
    url:
      j.applicationLink ??
      (j.guid ? `https://himalayas.app/jobs/${j.guid}` : "https://himalayas.app/"),
    description: truncate(stripHtml(String(j.description ?? j.excerpt ?? "")), 4000),
    salary,
    tags: Array.isArray(j.categories) ? j.categories.map(String) : [],
    postedAt: j.pubDate ? new Date(Number(j.pubDate) * 1000).toISOString() : undefined,
  };
}

async function searchHimalayas(options: JobSearchOptions): Promise<RawJob[]> {
  const query = options.keywords.slice(0, 3).join(" ") || "remote";
  const out: RawJob[] = [];

  // Pages hold at most 20. Three pages is enough breadth without spending
  // the unauthenticated rate limit.
  for (let page = 1; page <= 3; page++) {
    const params = new URLSearchParams({ q: query, sort: "recent", page: String(page) });
    const res = await fetch(`https://himalayas.app/jobs/api/search?${params.toString()}`, {
      headers: { ...UA, Accept: "application/json" },
      signal: options.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`Himalayas responded ${res.status}`);
    const data = await res.json();
    const rows: any[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.jobs)
        ? data.jobs
        : [];
    if (rows.length === 0) break;
    out.push(...rows.map(parseHimalayasJob));
    if (rows.length < 20) break;
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Jobicy — free remote jobs, no key, no sign-up                       */
/* ------------------------------------------------------------------ */

export function parseJobicyJob(j: any, i: number): RawJob {
  const geo = String(j.jobGeo ?? "").trim();
  const salary =
    j.salaryMin != null || j.salaryMax != null
      ? [
          String(j.salaryMin ?? "?"),
          String(j.salaryMax ?? "?"),
          j.salaryCurrency ? String(j.salaryCurrency) : "",
          j.salaryPeriod ? String(j.salaryPeriod) : "",
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  return {
    externalId: `jobicy:${j.id ?? i}`,
    source: "jobicy",
    title: String(j.jobTitle ?? "").trim(),
    company: String(j.companyName ?? "Unknown").trim(),
    location: geo || "Worldwide",
    country: geo && geo.toLowerCase() !== "anywhere" ? geo : "Worldwide",
    remote: true,
    employmentType: Array.isArray(j.jobType) ? j.jobType.join(", ") : j.jobType ?? undefined,
    url: j.url ?? (j.jobSlug ? `https://jobicy.com/jobs/${j.jobSlug}` : "https://jobicy.com/"),
    description: truncate(stripHtml(String(j.jobDescription ?? j.jobExcerpt ?? "")), 4000),
    salary,
    tags: Array.isArray(j.jobIndustry) ? j.jobIndustry.map(String) : [],
    postedAt: j.pubDate ?? undefined,
  };
}

async function searchJobicy(options: JobSearchOptions): Promise<RawJob[]> {
  const tag = options.keywords.slice(0, 2).join(" ").trim().slice(0, 50);
  const params = new URLSearchParams({ count: "100" });
  // `tag` only accepts 3-50 characters.
  if (tag.length >= 3) params.set("tag", tag);

  const res = await fetch(`https://jobicy.com/api/jobs?${params.toString()}`, {
    headers: { ...UA, Accept: "application/json" },
    signal: options.signal,
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`Jobicy responded ${res.status}`);
  const data = await res.json();
  if (data?.success === false) {
    const message = String(data?.error ?? data?.message ?? "").slice(0, 160);
    throw new Error(`Jobicy responded ${res.status}${message ? ` ${message}` : ""}`);
  }
  const rows: any[] = Array.isArray(data?.jobs) ? data.jobs : [];
  return rows.map(parseJobicyJob);
}

const JSEARCH_EMPLOYMENT: Record<string, string> = {
  full_time: "Full-time",
  fulltime: "Full-time",
  part_time: "Part-time",
  parttime: "Part-time",
  contract: "Contract",
  contractor: "Contract",
  contract_based: "Contract",
  internship: "Internship",
  temporary: "Temporary",
  permanent: "Permanent",
  casual: "Casual",
  freelance: "Freelance",
  self_employed: "Self-employed",
  apprentice: "Apprenticeship",
  volunteer: "Volunteer",
  other: "Other",
};

/** JSearch returns "FULL_TIME" and friends; turn them into readable labels. */
function employmentLabel(raw: unknown): string | undefined {
  const value = String(raw ?? "").trim();
  if (!value) return undefined;
  return JSEARCH_EMPLOYMENT[value.toLowerCase()] ?? value;
}

/** job_required_skills arrives as a list, or as an object wrapping one. */
function stringList(raw: unknown): string[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === "object") {
    const inner = (raw as { skills?: unknown }).skills;
    if (Array.isArray(inner)) list = inner;
  }
  return list.map((v) => String(v).trim()).filter(Boolean);
}

/** JSearch gives posted dates as ISO strings or epoch seconds. */
function postedDate(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === "") return undefined;
  if (typeof raw === "number") {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  const value = String(raw).trim();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

/** Map one JSearch v2 result onto our job shape. Exported for testing. */
export function parseJSearchJob(j: any): RawJob {
  const tags = stringList(j?.job_required_skills);
  const rawCountry = String(j?.job_country ?? "").trim();
  const country = /^[a-z]{2}$/i.test(rawCountry) ? rawCountry.toUpperCase() : rawCountry;
  const city = stripHtml(String(j?.job_city ?? "")).trim();
  return {
    externalId: `jsearch:${j?.job_id ?? `${j?.employer_name}-${j?.job_title}`}`,
    source: "jsearch",
    title: stripHtml(String(j?.job_title ?? "")).trim(),
    company: stripHtml(String(j?.employer_name ?? "Unknown")).trim(),
    companyUrl: j?.employer_website ?? undefined,
    location: city ? `${city}, ${country}` : country || undefined,
    country: country || undefined,
    remote:
      !!j?.job_is_remote ||
      /remote|anywhere|worldwide/i.test(`${j?.job_title ?? ""} ${j?.job_description ?? ""}`),
    employmentType: employmentLabel(j?.job_employment_type),
    url: j?.job_apply_link ?? j?.job_google_link ?? "",
    description: truncate(stripHtml(String(j?.job_description ?? "")), 4000),
    salary: j?.job_salary ?? undefined,
    tags,
    postedAt: postedDate(j?.job_posted_at_datetime_utc ?? j?.job_posted_at),
  };
}

/**
 * JSearch publishes two search endpoints. Plans differ in which one they are
 * entitled to, so try v2 and fall back to v1 rather than failing outright.
 */
/**
 * RapidAPI retired `/search`: it now answers 404 "Endpoint '/search' does not
 * exist". `/search-v2` is the only search endpoint, so there is no fallback
 * URL worth trying. A key that is not subscribed gets 403 "You are not
 * subscribed to this API", which is indistinguishable from a bad key.
 */
const JSEARCH_ENDPOINT = "https://jsearch.p.rapidapi.com/search-v2";

/** v2 has shipped both `{data: [...]}` and `{data: {jobs: [...]}}` shapes. */
export function jsearchRows(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.jobs)) return data.data.jobs;
  if (Array.isArray(data?.jobs)) return data.jobs;
  return [];
}

async function searchJSearch(options: JobSearchOptions): Promise<RawJob[]> {
  const key = options.rapidApiKey;
  if (!key) return [];
  const query = options.keywords.slice(0, 3).join(" ") || "jobs";
  const country = options.jobType === "onsite" ? "gh" : "us";

  const request = async (datePosted: string) => {
    const params = new URLSearchParams({
      query,
      page: "1",
      num_pages: "1",
      country,
      date_posted: datePosted,
    });
    const res = await fetch(`${JSEARCH_ENDPOINT}?${params.toString()}`, {
      headers: {
        "X-RapidAPI-Key": key,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
        "User-Agent": UA["User-Agent"],
      },
      signal: options.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      // RapidAPI explains the reason in the body (bad key, wrong plan), so
      // surface it instead of a bare status code.
      const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").trim();
      const detail = body ? ` ${truncate(body, 180)}` : "";
      throw new Error(`JSearch responded ${res.status}${detail}`);
    }
    return jsearchRows(await res.json());
  };

  try {
    // Prefer recent postings; widen to the whole board when the window is empty.
    let rows = await request("month");
    if (rows.length === 0) rows = await request("all");
    return rows.map(parseJSearchJob);
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error("JSearch request failed");
  }
}

/* ------------------------------------------------------------------ */
/* Sample board — curated examples so the flow works with zero setup   */
/* ------------------------------------------------------------------ */

const SAMPLE_JOBS: Omit<RawJob, "externalId" | "source">[] = [
  {
    title: "Senior Frontend Engineer (React)",
    company: "Hubtel",
    companyUrl: "https://www.hubtel.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.hubtel.com/careers",
    description:
      "Hubtel is Ghana's leading customer engagement platform for payments, logistics and commerce. We are hiring a Senior Frontend Engineer to own the merchant dashboard used by 400,000+ businesses. You will lead React/TypeScript architecture, mentor two junior engineers, and ship weekly. Requirements: 5+ years with React, TypeScript and modern CSS; experience with design systems; comfortable owning outcomes with little supervision.",
    salary: "GHS 12,000 – 18,000 / month",
    tags: ["React", "TypeScript", "Tailwind CSS", "JavaScript"],
    postedAt: daysAgoIso(2),
  },
  {
    title: "Backend Engineer, Payments",
    company: "Chipper Cash",
    companyUrl: "https://www.chippercash.com",
    location: "Accra, Ghana (Hybrid)",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.chippercash.com/careers",
    description:
      "Chipper Cash is building the next generation of cross-border payments for Africa. Our Accra hub is looking for a Backend Engineer to work on ledger integrity and settlement pipelines. You will write Go and Python services, design idempotent APIs, and instrument everything. Requirements: 3+ years backend experience, strong SQL, experience with distributed systems, and a bias for simple, correct code.",
    salary: "Competitive + equity",
    tags: ["Go", "Python", "PostgreSQL", "REST API", "Docker"],
    postedAt: daysAgoIso(4),
  },
  {
    title: "Data Analyst",
    company: "mPharma",
    companyUrl: "https://www.mpharma.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.mpharma.com/careers",
    description:
      "mPharma is reimagining pharmacy care across Africa. We are looking for a Data Analyst to turn patient and inventory data into decisions. You will own dashboards in Power BI, write SQL against our warehouse, and partner with operations in Ghana and Nigeria. Requirements: 2+ years in analytics, advanced SQL, Power BI or Tableau, and a knack for explaining data clearly.",
    salary: "GHS 8,000 – 12,000 / month",
    tags: ["SQL", "Power BI", "data analysis", "Excel"],
    postedAt: daysAgoIso(6),
  },
  {
    title: "Customer Experience Specialist",
    company: "Vodafone Ghana",
    companyUrl: "https://www.vodafone.com.gh",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.vodafone.com.gh/careers/",
    description:
      "Vodafone Ghana is hiring Customer Experience Specialists for our Accra contact centre. You will resolve customer issues across mobile, broadband and financial services, and feed product insights back to the business. Requirements: excellent communication in English and Twi, 1+ year in a customer-facing role, composure under pressure.",
    salary: "Attractive + benefits",
    tags: ["customer service", "CRM", "call center"],
    postedAt: daysAgoIso(8),
  },
  {
    title: "Network Operations Engineer",
    company: "MTN Ghana",
    companyUrl: "https://www.mtn.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.mtn.com/careers/",
    description:
      "MTN Ghana is looking for a Network Operations Engineer to monitor and maintain radio and transmission infrastructure across the Greater Accra region. You will triage alarms, lead incident bridges, and drive root-cause analysis. Requirements: degree in Electrical/Telecom Engineering, 3+ years in NOC operations, working knowledge of routing and switching.",
    salary: "Competitive",
    tags: ["networking", "DevOps", "Linux"],
    postedAt: daysAgoIso(10),
  },
  {
    title: "Audit Associate",
    company: "KPMG Ghana",
    companyUrl: "https://kpmg.com/gh",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://kpmg.com/gh/en/home/careers.html",
    description:
      "KPMG Ghana is hiring Audit Associates to join our financial services practice. You will plan and execute audit engagements, test controls, and build workpapers that withstand scrutiny. Requirements: accounting/finance degree, ACA/ACCA progress is an advantage, strong Excel, and willingness to travel to client sites.",
    salary: "GHS 4,000 – 6,500 / month",
    tags: ["audit", "accounting", "financial analysis", "Excel"],
    postedAt: daysAgoIso(12),
  },
  {
    title: "Relationship Manager, SME Banking",
    company: "Ecobank Ghana",
    companyUrl: "https://www.ecobank.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.ecobank.com/careers",
    description:
      "Ecobank is the leading pan-African bank. Our SME Banking team is hiring a Relationship Manager to grow a portfolio of 80+ small and medium businesses. You will structure facilities, manage credit risk, and deliver digital banking solutions. Requirements: 4+ years in banking or business banking, strong sales instincts, and a degree in finance or business.",
    salary: "Base + commission",
    tags: ["banking", "sales", "business development", "CRM"],
    postedAt: daysAgoIso(14),
  },
  {
    title: "Quality Assurance Officer",
    company: "Twellium Industrial",
    companyUrl: "https://www.twellium.com",
    location: "Tema, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.twellium.com/careers",
    description:
      "Twellium Industrial (manufacturer of Bel-Aqua, Rush and other household brands) is hiring a Quality Assurance Officer at our Tema plant. You will run laboratory tests, enforce HACCP standards, and investigate deviations. Requirements: food science or chemistry background, 2+ years in QA, attention to detail.",
    salary: "GHS 3,500 – 5,000 / month",
    tags: ["QA", "testing", "compliance"],
    postedAt: daysAgoIso(16),
  },
  {
    title: "Content & Social Media Lead",
    company: "KickOff",
    companyUrl: "https://www.kickoff.com",
    location: "Accra, Ghana (Hybrid)",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.kickoff.com/careers",
    description:
      "KickOff is Ghana's home of football. We are looking for a Content & Social Media Lead to grow our audience across Instagram, X, TikTok and YouTube. You will edit match footage, write sharp captions, and run campaigns around the Premier League and Black Stars. Requirements: portfolio of published work, video editing skills, deep football knowledge.",
    salary: "GHS 6,000 – 9,000 / month",
    tags: ["content writing", "social media", "video editing", "copywriting"],
    postedAt: daysAgoIso(18),
  },
  {
    title: "Logistics Coordinator",
    company: "Jetstream Africa",
    companyUrl: "https://www.jetstreamafrica.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.jetstreamafrica.com/careers",
    description:
      "Jetstream Africa is a cross-border supply chain platform for agricultural goods. We are hiring a Logistics Coordinator to manage shipments out of the Tema port. You will negotiate freight rates, track containers, and keep exporters informed. Requirements: 3+ years in logistics, strong Excel, calm under pressure.",
    salary: "GHS 7,000 – 10,000 / month",
    tags: ["logistics", "supply chain", "procurement", "Excel"],
    postedAt: daysAgoIso(20),
  },
  {
    title: "Public Health Programme Officer",
    company: "Planned Parenthood Association of Ghana",
    companyUrl: "https://www.ppag-gh.org",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.ppag-gh.org",
    description:
      "PPAG is hiring a Programme Officer to deliver sexual and reproductive health programmes across the Greater Accra region. You will manage community outreach, train volunteers, and report to donors. Requirements: public health degree, 3+ years programme experience, excellent report writing.",
    salary: "GHS 5,500 – 8,000 / month",
    tags: ["public health", "project management", "grant writing"],
    postedAt: daysAgoIso(22),
  },
  {
    title: "Electrical Engineer",
    company: "Ghana Grid Company (GRIDCo)",
    companyUrl: "https://www.gridcogh.com",
    location: "Tema, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.gridcogh.com/careers",
    description:
      "GRIDCo operates Ghana's national interconnected transmission system. We are hiring Electrical Engineers to maintain substations and transmission lines. You will conduct switching operations, fault analysis and protection settings. Requirements: electrical engineering degree, 2+ years in power systems, knowledge of protection relays.",
    salary: "Competitive + allowances",
    tags: ["electrical engineering", "AutoCAD", "compliance"],
    postedAt: daysAgoIso(24),
  },
  {
    title: "Registered General Nurse",
    company: "Nyaho Medical Centre",
    companyUrl: "https://www.nyahomedical.com",
    location: "Accra, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.nyahomedical.com",
    description:
      "Nyaho Medical Centre is a leading private hospital in Accra. We are recruiting Registered General Nurses for our inpatient and outpatient units. You will deliver patient care, administer medication and maintain records. Requirements: RGN qualification, Ghana Nursing and Midwifery Council registration, 2+ years experience.",
    salary: "GHS 3,000 – 4,500 / month",
    tags: ["nursing", "public health"],
    postedAt: daysAgoIso(26),
  },
  {
    title: "Graduate Trainee, Supply Chain",
    company: "Unilever Ghana",
    companyUrl: "https://www.unilever.com.gh",
    location: "Tema, Ghana",
    country: "Ghana",
    remote: false,
    employmentType: "Full-time",
    url: "https://www.unilever.com.gh/careers/",
    description:
      "Unilever Ghana is hiring Graduate Trainees in Supply Chain for our Tema factory. The 18-month programme rotates through planning, procurement and logistics with a permanent role at the end. Requirements: first degree in supply chain, engineering or business, strong analytical skills, and a genuine interest in manufacturing.",
    salary: "Training stipend + benefits",
    tags: ["supply chain", "procurement", "logistics", "Excel"],
    postedAt: daysAgoIso(28),
  },
  {
    title: "Software Engineer (Remote, Africa)",
    company: "Andela",
    companyUrl: "https://www.andela.com",
    location: "Remote — Africa",
    country: "Ghana",
    remote: true,
    employmentType: "Full-time",
    url: "https://www.andela.com/careers",
    description:
      "Andela matches exceptional technologists across Africa with global companies. We are onboarding Software Engineers into our network for long-term engagements with clients in the US and Europe. You will work in distributed agile teams. Requirements: 3+ years professional experience, strong JavaScript or Python, excellent written English, and a reliable home setup.",
    salary: "USD 30k – 60k / year",
    tags: ["JavaScript", "Python", "React", "Node.js", "REST API"],
    postedAt: daysAgoIso(3),
  },
  {
    title: "Customer Support Specialist (Remote)",
    company: "Zapier",
    companyUrl: "https://zapier.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://zapier.com/jobs",
    description:
      "Zapier helps people automate work. Our support team is fully distributed and hiring a Customer Support Specialist for the EMEA timezone. You will troubleshoot workflows, write clear help docs and escalate bugs. Requirements: 2+ years in support, comfort with APIs and no-code tools, outstanding written communication.",
    salary: "USD 55k – 75k / year",
    tags: ["customer support", "REST API", "content writing"],
    postedAt: daysAgoIso(5),
  },
  {
    title: "Product Designer (Remote)",
    company: "Doist",
    companyUrl: "https://doist.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://doist.com/careers",
    description:
      "Doist makes Todoist and Todoist. We are a fully remote team of ~100 and we are hiring a Product Designer to own onboarding and mobile experiences. Requirements: 4+ years designing shipped products, strong Figma skills, a portfolio showing systems thinking, and async communication habits.",
    salary: "USD 80k – 110k / year",
    tags: ["Figma", "UI/UX", "product design", "prototyping"],
    postedAt: daysAgoIso(7),
  },
  {
    title: "Growth Marketing Manager (Remote)",
    company: "SafetyWing",
    companyUrl: "https://safetywing.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://safetywing.com/careers",
    description:
      "SafetyWing builds borderless health and insurance products for remote workers. We are hiring a Growth Marketing Manager to run acquisition experiments across paid and content channels. Requirements: 5+ years in growth, strong SQL and analytics, and a track record of shipping tests weekly.",
    salary: "USD 70k – 100k / year",
    tags: ["growth marketing", "SEO", "Google Ads", "SQL", "data analysis"],
    postedAt: daysAgoIso(9),
  },
  {
    title: "WordPress Engineer (Remote)",
    company: "Automattic",
    companyUrl: "https://automattic.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://automattic.com/work-with-us/",
    description:
      "Automattic is the company behind WordPress.com and Tumblr. We are hiring Engineers to build and maintain WordPress.com experiences. Requirements: 3+ years with PHP and JavaScript, experience with large codebases, and a love of open source. Async, written-first culture.",
    salary: "USD 70k – 120k / year",
    tags: ["PHP", "JavaScript", "React", "SQL"],
    postedAt: daysAgoIso(11),
  },
  {
    title: "Technical Support Engineer (Remote)",
    company: "Supabase",
    companyUrl: "https://supabase.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://supabase.com/careers",
    description:
      "Supabase is an open-source Firebase alternative. We are hiring Technical Support Engineers to help developers debug Postgres, Auth and Storage. Requirements: strong SQL, experience with Node.js or Python, and the ability to explain complex things simply.",
    salary: "USD 60k – 90k / year",
    tags: ["SQL", "PostgreSQL", "Node.js", "customer support"],
    postedAt: daysAgoIso(13),
  },
  {
    title: "Social Media Manager (Remote)",
    company: "Buffer",
    companyUrl: "https://buffer.com",
    location: "Remote — Worldwide",
    country: "Worldwide",
    remote: true,
    employmentType: "Full-time",
    url: "https://buffer.com/careers",
    description:
      "Buffer is a social media management platform with a fully remote team. We are hiring a Social Media Manager to run our own channels and sharpen our editorial voice. Requirements: 3+ years managing brand social, excellent copywriting, and comfort with analytics.",
    salary: "USD 65k – 85k / year",
    tags: ["social media", "copywriting", "content writing", "SEO"],
    postedAt: daysAgoIso(15),
  },
];

function daysAgoIso(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

export function searchSampleBoard(options: JobSearchOptions): RawJob[] {
  const keywords = options.keywords.map((k) => normalizeText(k)).filter(Boolean);
  const scored = SAMPLE_JOBS.map((job) => {
    const haystack = normalizeText(`${job.title} ${job.company} ${job.tags.join(" ")} ${job.description}`);
    let score = 0;
    for (const keyword of keywords) {
      if (haystack.includes(keyword)) score += job.title.toLowerCase().includes(keyword) ? 3 : 1;
    }
    if (options.jobType === "remote" && job.remote) score += 2;
    if (options.jobType === "onsite" && !job.remote) score += 2;
    if (options.jobType === "hybrid") score += 1;
    return { job, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, options.limit ?? 14).map(({ job }, i) => ({
    ...job,
    externalId: `sample:${i + 1}`,
    source: "adwuma-board",
  }));
}

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

function dedupe(jobs: RawJob[]): RawJob[] {
  const seen = new Map<string, RawJob>();
  for (const job of jobs) {
    if (!job.title || !job.company) continue;
    const key = `${normalizeText(job.title)}|${normalizeText(job.company)}`;
    if (!seen.has(key)) seen.set(key, job);
  }
  return [...seen.values()];
}

export async function searchJobs(options: JobSearchOptions): Promise<RawJob[]> {
  const limit = options.limit ?? 60;
  const settled = await Promise.allSettled([
    searchRemotive(options),
    searchRemoteOk(options),
    searchHimalayas(options),
    searchJobicy(options),
    searchJSearch(options),
    options.includeSample === false ? Promise.resolve([]) : Promise.resolve(searchSampleBoard(options)),
  ]);

  const errors = settled
    .filter((r): r is PromiseRejectedResult => r.status === "rejected")
    .map((r) => String(r.reason?.message ?? r.reason));

  const merged = dedupe(settled.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  return merged.slice(0, limit);
}

export function providerErrorsFrom(
  settled: PromiseSettledResult<unknown>[]
): string[] {
  return settled
    .filter((r): r is PromiseRejectedResult => r.status === "rejected")
    .map((r) => String(r.reason?.message ?? r.reason));
}

export async function searchJobsWithDiagnostics(options: JobSearchOptions): Promise<{
  jobs: RawJob[];
  errors: string[];
  counts: Record<string, number>;
}> {
  const limit = options.limit ?? 60;
  const settled = await Promise.allSettled([
    searchRemotive(options),
    searchRemoteOk(options),
    searchHimalayas(options),
    searchJobicy(options),
    searchJSearch(options),
    options.includeSample === false ? Promise.resolve([]) : Promise.resolve(searchSampleBoard(options)),
  ]);

  const counts: Record<string, number> = {
    remotive: 0,
    remoteok: 0,
    himalayas: 0,
    jobicy: 0,
    jsearch: 0,
    "adwuma-board": 0,
  };
  const merged = dedupe(settled.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  for (const job of merged) counts[job.source] = (counts[job.source] ?? 0) + 1;

  return {
    jobs: merged.slice(0, limit),
    errors: providerErrorsFrom(settled),
    counts,
  };
}

export function isSampleJob(job: RawJob): boolean {
  return job.source === "adwuma-board";
}
