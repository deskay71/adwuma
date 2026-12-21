import type { RawJob } from "./jobs";
import { firstName, hashString, pick, truncate } from "./utils";

export type Tone = "warm" | "direct" | "bold";

export interface ComposeProfile {
  fullName: string | null;
  headline: string | null;
  location: string;
  yearsExperience: number;
  skills: string[];
  portfolioUrl: string | null;
  achievements: string[];
}

export interface ComposeResult {
  subject: string;
  body: string;
  wordCount: number;
  hooks: string[];
}

const CLICHES = [
  /^dear (sir|madam|hr|hiring team|recruiter)/i,
  /i hope (this|my) (email|message) finds you well/i,
  /i am writing to express my interest/i,
  /please find (attached|enclosed)/i,
  /i am a (hard[- ]?working|self[- ]?starter|results[- ]?driven|dynamic|passionate|motivated) /i,
  /(rockstar|ninja|guru|wizard)/i,
  /i would (love to|like to) (leverage|utilize) my skills/i,
  /thank you for (your time|considering me)/i,
  /yours (sincerely|faithfully|truly)/i,
];

function sanitize(text: string): string {
  let out = text;
  for (const pattern of CLICHES) out = out.replace(pattern, "");
  return out.replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
}

const PROPER_NOUNS =
  /^(ghana|accra|kumasi|tema|tamale|cape coast|nigeria|kenya|africa|african|youtube|github|linkedin|google|meta|apple|amazon|microsoft|airbnb|stripe|shopify|slack|figma|notion|tiktok|instagram|javascript|typescript|react|node|python|docker|kubernetes|postgres|mongodb|accra)/i;

function lowerFirst(value: string): string {
  const firstWord = value.split(/\s+/)[0] ?? "";
  if (PROPER_NOUNS.test(firstWord)) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function list(items: string[]): string {
  const clean = items.map((i) => i.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")}, and ${clean[clean.length - 1]}`;
}

function sentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && s.length < 320);
}

/** The first real claim a company makes about itself. */
function companyClaim(job: RawJob, company?: string): string | null {
  const all = sentences(job.description);
  const skip = /(we are (hiring|looking|seeking)|we'?re (hiring|looking|seeking)|apply now|join our team|about the role|the role)/i;
  const claim = all.find((s) => !skip.test(s));
  if (!claim) return null;
  let cleaned = claim.replace(/[.!?]+$/, "");
  if (company) {
    cleaned = cleaned.replace(new RegExp(`^${escapeRegExp(company)}\\s+(?:is|are|was|has)\\s+`, "i"), "");
  }
  if (cleaned.length > 130) {
    cleaned = truncate(cleaned, 120);
    cleaned = cleaned.replace(/\s+\S*$/, "");
  }
  return lowerFirst(cleaned);
}

export function extractRequirements(description: string): string[] {
  const reqWords =
    /(require|must have|must be|experience with|familiar with|knowledge of|proficien|you will|you'll|you should|degree in|bonus|nice to have|ideally|looking for|strong understanding)/i;
  return sentences(description).filter((s) => reqWords.test(s)).slice(0, 6);
}

function matchedRequirements(job: RawJob, skills: string[]): string[] {
  const reqs = extractRequirements(job.description);
  const lowerSkills = skills.map((s) => s.toLowerCase());
  return reqs.filter((r) => lowerSkills.some((s) => r.toLowerCase().includes(s))).slice(0, 3);
}

/** Turn "You will lead the rebuild…" into "lead the rebuild…". */
function cleanRequirement(sentence: string): string {
  let cleaned = sentence.trim();
  cleaned = cleaned.replace(
    /^\s*(?:the\s+)?(?:ideal candidate|you'?re looking for|we'?re looking for|we are looking for|requirements?|what you'?ll do|you'?ll|you will|must have|should have|experience with|familiar with|knowledge of|ideally,?|bonus|nice to have|proficiency in)\b[:\s,]*/i,
    ""
  );
  cleaned = cleaned.replace(/^\s*you\b[:\s,]*/i, "");
  cleaned = cleaned.replace(/^[A-Z]/, (c) => c.toLowerCase());
  return truncate(cleaned, 90).replace(/[,;:\s]+$/, "");
}

function isAre(items: string[]): string {
  return items.length > 1 ? "are" : "is";
}

function yearsLine(years: number): string {
  if (years <= 0) return "early in my career";
  if (years === 1) return "the last year";
  return `the last ${years} years`;
}

function achievementLine(profile: ComposeProfile, seed: number): string | null {
  const achievements = profile.achievements
    .map((a) => a.replace(/^[-•*]\s*/, "").replace(/[.]+$/, "").trim())
    .filter((a) => a.length > 15);
  if (achievements.length === 0) return null;
  const chosen = pick(achievements, seed);
  return lowerFirst(chosen);
}

function curiousQuestion(job: RawJob, seed: number): string {
  const tags = job.tags.slice(0, 2);
  const options = [
    `what does the first 90 days actually look like for this role?`,
    `is the team more build-from-scratch or scale-what-exists right now?`,
    tags.length
      ? `how much of the day is ${tags[0]} versus everything else?`
      : `what's the part of this job the last person found hardest?`,
    `is this a role you'd want filled in the next month, or are you keeping options open?`,
  ];
  return pick(options, seed);
}

function opener(
  profile: ComposeProfile,
  job: RawJob,
  matchedSkills: string[],
  seed: number
): string {
  const name = profile.fullName ? firstName(profile.fullName) : "";
  const company = job.company;
  const role = job.title;

  // Specific openers first — they are the ones that get replies.
  const strong: string[] = [];

  if (matchedSkills.length >= 2) {
    strong.push(
      `I saw ${company} is hiring a ${role} — and it lines up with ${yearsLine(
        profile.yearsExperience
      )} of work in ${list(matchedSkills.slice(0, 2))}.`
    );
    const top = matchedSkills.slice(0, 2);
    strong.push(
      `The ${role} role at ${company} caught my eye because ${list(top)} ${isAre(
        top
      )} most of what I've been doing for ${yearsLine(profile.yearsExperience)}.`
    );
  }

  const claim = companyClaim(job, company);
  if (claim) {
    strong.push(
      `I read that ${company} is ${claim} — so when the ${role} opening came up, I wanted to write a proper note instead of firing off another application.`
    );
  }

  const remoteFit =
    job.remote && /accra|ghana|lagos|nairobi|kenya|nigeria|africa/i.test(profile.location)
      ? `I work remotely out of ${profile.location}, and one thing that took a while to learn is how to stay useful without an office. Your ${role} role reads like a team that already values that.`
      : null;

  if (strong.length > 0) {
    const text = pick(strong, seed);
    return name && seed % 3 === 0 ? `${name} here. ${text}` : text;
  }

  const fallbacks: string[] = [
    `${role} at ${company}. That's a brief I'd genuinely drop things for.`,
    `Quick question about the ${role} role at ${company}: ${curiousQuestion(job, seed)}.`,
  ];
  if (remoteFit) fallbacks.push(remoteFit);
  if (matchedSkills.length === 1) {
    fallbacks.push(
      `I've spent ${yearsLine(profile.yearsExperience)} working with ${matchedSkills[0]}, and ${company} is the kind of place I'd want to do that.`
    );
  }
  fallbacks.push(
    `I'm a ${profile.headline ?? "professional"} based in ${profile.location}, and ${company} keeps coming up when I look for teams doing work I'd want to be part of.`
  );

  const text = pick(fallbacks, seed);
  return name && seed % 3 === 0 ? `${name} here. ${text}` : text;
}

function proof(
  profile: ComposeProfile,
  job: RawJob,
  matchedSkills: string[],
  matchedReqs: string[],
  seed: number
): string {
  const skills = profile.skills.slice(0, 4);
  const achievement = achievementLine(profile, seed);
  const req = matchedReqs[0];

  const openers: string[] = [];

  if (achievement && skills.length) {
    openers.push(
      `In my most recent role I ${achievement}. That's the kind of work I'd be doing at ${job.company}${
        skills.length ? ` — ${list(skills.slice(0, 3))}` : ""
      }.`
    );
  }

  if (req && skills.length) {
    const clean = cleanRequirement(req);
    if (clean.length > 8) {
      openers.push(
        `You're looking for someone who can ${clean} — I've spent ${yearsLine(
          profile.yearsExperience
        )} doing exactly that, most of it with ${list(skills.slice(0, 3))}.`
      );
    }
  }

  if (matchedSkills.length) {
    openers.push(
      `The short version: ${list(matchedSkills.slice(0, 3))}, ${yearsLine(
        profile.yearsExperience
      )} of it, and a habit of shipping things other people can actually use.`
    );
  }

  if (skills.length) {
    openers.push(
      `I've spent ${yearsLine(profile.yearsExperience)} working with ${list(
        skills.slice(0, 3)
      )}, and I tend to be the person who turns "someone should fix that" into a shipped fix.`
    );
  }

  if (openers.length === 0) {
    openers.push(
      `I've spent ${yearsLine(profile.yearsExperience)} doing work I can point at, and I'm careful about joining teams where I can't tell what good looks like.`
    );
  }

  return pick(openers, seed);
}

function differentiator(profile: ComposeProfile, job: RawJob, attachCv: boolean): string {
  const lines: string[] = [];
  if (job.remote) {
    lines.push(
      `I'm based in ${profile.location} (GMT), so I overlap cleanly with both West African and European hours.`
    );
  } else {
    lines.push(`I'm based in ${profile.location} and can work on-site without a relocation.`);
  }
  if (profile.portfolioUrl) {
    lines.push(`My portfolio is here: ${profile.portfolioUrl}`);
  }
  if (attachCv) lines.push("My CV is attached.");
  return lines.join(" ");
}

function callToAction(tone: Tone, job: RawJob, seed: number): string {
  const variants: Record<Tone, string[]> = {
    warm: [
      `If this sounds like the profile you're after, I'd genuinely enjoy a short call — I'm free most afternoons.`,
      `Happy to send a one-page summary of relevant work if that's easier than a call.`,
      `Either way, thanks for reading — and for building something worth writing a real note about.`,
    ],
    direct: [
      `If this looks like a fit, let's talk this week. If not, a one-line reply is still useful.`,
      `I can share a one-page summary of relevant work today if that helps you decide.`,
      `Worth a 15-minute call? If not, no hard feelings.`,
    ],
    bold: [
      `I think I could move the needle on ${job.tags[0] ?? "this"} within a month — happy to prove it on a paid trial.`,
      `If you want someone who ships rather than someone who interviews well, I'm your candidate.`,
      `Let's skip the formalities: a 20-minute call and you'll know if I'm the one.`,
    ],
  };
  return pick(variants[tone], seed);
}

function signoff(profile: ComposeProfile, seed: number): string {
  const name = profile.fullName ?? "Adwuma";
  const options = ["Best,", "Cheers,", "Thanks,", "Talk soon,"];
  return `${pick(options, seed)}\n${name}`;
}

function subject(job: RawJob, profile: ComposeProfile, seed: number): string {
  const role = job.title;
  const company = job.company;
  const skill = profile.skills[0];
  const variants = [
    `${role} at ${company} — a quick note`,
    `${role} · ${skill ?? profile.headline ?? "a strong fit"} · ${profile.location}`,
    `${company} ${role}: two things I'd bring`,
    `the ${role} role at ${company}`,
    `${role} at ${company}`,
  ];
  return pick(variants, seed);
}

export function composeEmail(
  profile: ComposeProfile,
  job: RawJob,
  options: {
    tone?: Tone;
    kind?: "application" | "followup";
    seed?: number;
    attachCv?: boolean;
  } = {}
): ComposeResult {
  const tone = options.tone ?? "warm";
  const kind = options.kind ?? "application";
  const base = options.seed ?? hashString(`${job.externalId}:${job.title}`);
  // Tone and version shift the template so rewrites feel fresh, not re-shuffled.
  const seed = base + tone.length * 11 + (kind === "followup" ? 7 : 0);

  const matchedSkills = profile.skills
    .filter((s) => {
      const lower = `${job.title} ${job.tags.join(" ")} ${job.description}`.toLowerCase();
      return lower.includes(s.toLowerCase());
    })
    .slice(0, 4);
  const matchedReqs = matchedRequirements(job, profile.skills);

  const hooks: string[] = [];
  const claim = companyClaim(job, job.company);
  if (claim) hooks.push("referenced what the company actually does");
  if (matchedReqs.length) hooks.push("answered a stated requirement directly");
  if (profile.achievements.length) hooks.push("led with a real result");

  if (kind === "followup") {
    const name = recipientGreeting(job);
    const role = job.title;
    const days = 5;
    const body = sanitize(
      [
        `Hi ${name},`,
        "",
        `Following up on the note I sent ${days} days ago about the ${role} role at ${job.company}.`,
        "",
        proof(profile, job, matchedSkills, matchedReqs, seed),
        "",
        `If the timing isn't right, a one-line reply is genuinely useful — I'm tracking a few other roles and I'd rather know either way.`,
        "",
        signoff(profile, seed),
      ].join("\n")
    );
    return {
      subject: `Re: ${subject(job, profile, seed)}`,
      body,
      wordCount: body.split(/\s+/).filter(Boolean).length,
      hooks,
    };
  }

  const greetingName = recipientGreeting(job);
  const openerLine = opener(profile, job, matchedSkills, seed);
  const proofLine = proof(profile, job, matchedSkills, matchedReqs, seed);
  const diffLine = differentiator(profile, job, options.attachCv ?? false);
  const cta = callToAction(tone, job, seed);
  const ps =
    profile.portfolioUrl && seed % 2 === 0
      ? `P.S. ${profile.portfolioUrl} has the two projects I'm proudest of.`
      : null;

  const parts = [
    `Hi ${greetingName},`,
    "",
    openerLine,
    "",
    proofLine,
    "",
    diffLine,
    "",
    cta,
  ];
  if (ps) parts.push("", ps);
  parts.push("", signoff(profile, seed));

  const body = sanitize(parts.join("\n"));
  return {
    subject: subject(job, profile, seed),
    body,
    wordCount: body.split(/\s+/).filter(Boolean).length,
    hooks,
  };
}

function recipientGreeting(job: RawJob): string {
  const cleaned = (job.company ?? "").replace(/[^a-zA-Z ]/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const word = words[0];
  if (word && word.length > 1 && !/^(the|and|for)$/i.test(word)) return `${word} team`;
  return "there";
}

/* ------------------------------------------------------------------ */
/* Recipient + sending helpers                                         */
/* ------------------------------------------------------------------ */

export function guessRecipientEmail(job: {
  companyUrl?: string | null;
  company_url?: string | null;
}): string {
  const raw = job.companyUrl ?? job.company_url ?? "";
  const domain = raw.replace(/^https?:\/\//, "").replace(/\/.*$/, "").trim();
  if (!domain) return "";
  const local = ["careers", "jobs", "hiring", "talent", "hr", "hello", "info"];
  return `${local[0]}@${domain}`;
}

export function guessRecipientName(job: RawJob): string {
  return job.company.replace(/[^a-zA-Z ]/g, " ").trim().split(/\s+/)[0] ?? "";
}

export function gmailComposeUrl(input: {
  to?: string;
  subject: string;
  body: string;
}): string {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    su: input.subject,
    body: input.body,
  });
  if (input.to) params.set("to", input.to);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function mailtoUrl(input: { to?: string; subject: string; body: string }): string {
  const params = new URLSearchParams({ subject: input.subject, body: input.body });
  const to = input.to ? encodeURIComponent(input.to) : "";
  return `mailto:${to}?${params.toString()}`;
}

/* ------------------------------------------------------------------ */
/* Optional LLM polish (only when the user supplies an OpenAI key)     */
/* ------------------------------------------------------------------ */

export async function polishWithLlm(
  draft: ComposeResult,
  profile: ComposeProfile,
  job: RawJob,
  apiKey: string
): Promise<ComposeResult> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content:
            "You rewrite job-application cold emails so they sound like a thoughtful human wrote them. " +
            "Keep every concrete fact (names, skills, numbers, links, company specifics). " +
            "Remove corporate clichés. Keep it under 140 words, plain text, no headings, no bullet points, no emoji. " +
            "Return JSON: {\"subject\": string, \"body\": string}.",
        },
        {
          role: "user",
          content: `Candidate: ${profile.fullName ?? ""} — ${profile.headline ?? ""} — ${profile.location}. ` +
            `Skills: ${profile.skills.slice(0, 8).join(", ")}. ` +
            `Experience: ${profile.yearsExperience} years. Portfolio: ${profile.portfolioUrl ?? "none"}\n\n` +
            `Job: ${job.title} at ${job.company}. Location: ${job.location ?? "unspecified"}. ` +
            `Description: ${truncate(job.description, 1200)}\n\n` +
            `Draft subject: ${draft.subject}\nDraft body:\n${draft.body}`,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) throw new Error(`OpenAI responded ${res.status}`);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty response");
  const parsed = JSON.parse(content) as { subject?: string; body?: string };
  const body = sanitize(parsed.body ?? draft.body);
  return {
    subject: (parsed.subject ?? draft.subject).trim(),
    body,
    wordCount: body.split(/\s+/).filter(Boolean).length,
    hooks: [...draft.hooks, "polished by AI"],
  };
}
