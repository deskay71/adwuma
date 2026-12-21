import type { RawJob } from "./jobs";
import type { LlmTarget } from "./llm";
import { hashString, pick, truncate } from "./utils";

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

/* ------------------------------------------------------------------ */
/* Language guards: no corporate filler, no em or en dashes            */
/* ------------------------------------------------------------------ */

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
  /(i look forward to (hearing from you|your reply|the opportunity))/i,
  /(please do not hesitate to)/i,
  /(i am confident that i would)/i,
];

/**
 * Generic words and corporate filler, with the concrete replacement where
 * one exists. Longer phrases are listed first so they win.
 */
const GENERIC: [RegExp, string][] = [
  // Hedging and filler adverbs.
  [/\b(?:i believe|i think|i feel|i would argue|i would say)\b,?\s*/gi, ""],
  [/\b(?:just|really|very|extremely|truly|genuinely|highly|incredibly|absolutely|actually|quite|simply)\s+/gi, ""],
  [/\b(?:perhaps|probably|hopefully)\b,?\s*/gi, ""],
  // Boilerplate openers.
  [/\bi am writing to (?:express my interest|apply for|inquire about)\b[^.]*\.?\s*/gi, ""],
  [/\bi would (?:love|like) to (?:leverage|utilize|utilise)\b/gi, "I would use"],
  [/\b(?:leverage|utilize|utilise)\b/gi, "use"],
  [/\bpassionate about\b/gi, "interested in"],
  [/\b(?:hard[- ]?working|hardworking|self[- ]?starter|results[- ]?driven|detail[- ]?oriented|goal[- ]?oriented|team player|go[- ]?getter|dynamic|proactive|motivated|driven|energetic|enthusiastic)\b,?\s*/gi, ""],
  [/\bproven track record\b/gi, "track record"],
  [/\bstrong work ethic\b,?\s*/gi, ""],
  [/\bthink outside the box\b,?\s*/gi, ""],
  [/\bhit the ground running\b,?\s*/gi, ""],
  [/\bmove the needle\b/gi, "change the numbers"],
  [/\bcircle back\b/gi, "reply"],
  [/\btouch base\b/gi, "talk"],
  [/\bworld[- ]class|best[- ]in[- ]class|cutting[- ]edge|state[- ]of[- ]the[- ]art|industry[- ]leading|market[- ]leading|top[- ]tier\b,?\s*/gi, ""],
  [/\b(?:leading|renowned|premier|prestigious|foremost)\b,?\s*/gi, ""],
  [/\bfast[- ]paced\b,?\s*/gi, ""],
  [/\bmission[- ]driven\b,?\s*/gi, ""],
  [/\b(?:excited|thrilled|delighted|honoured|honored) to\b/gi, "happy to"],
  [/\b(?:perfect fit|ideal candidate|perfect candidate|right fit)\b,?\s*/gi, ""],
  [/\bstrong\b,?\s*/gi, ""],
  [/\b((?:a|an|the|this|that|great|exciting|amazing|wonderful|fantastic|new)\s+)opportunit(?:y|ies)\b/gi, "$1role"],
  [/\bsynerg(?:y|istic|ies)\b,?\s*/gi, ""],
  [/\b(?:rockstar|ninja|guru|wizard|superhero)\b,?\s*/gi, ""],
];

/** Em and en dashes are banned from outgoing mail. */
function scrubDashes(text: string): string {
  return text
    .replace(/\s+[—–]\s+/g, ", ")
    .replace(/[—–]/g, " ")
    .replace(/---+/g, ",");
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([,;:])(?=[,;:])/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/[ \t]*\.{2,}/g, ".")
    .replace(/\(\s*\)/g, "")
    .replace(/^\s*[,;:.]\s*/, "")
    // Only capitalise real sentence starts: the top of the mail and the top of
    // a paragraph. Capitalising after ". " would mangle "P.S. https://…".
    .replace(/(^|\n\n)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase())
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function sanitize(text: string): string {
  let out = text;
  for (const pattern of CLICHES) out = out.replace(pattern, "");
  for (const [pattern, replacement] of GENERIC) out = out.replace(pattern, replacement);
  out = scrubDashes(out);
  return tidy(out);
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const PROPER_NOUNS =
  /^(ghana|accra|kumasi|tema|tamale|cape coast|nigeria|kenya|africa|african|youtube|github|linkedin|google|meta|apple|amazon|microsoft|airbnb|stripe|shopify|slack|figma|notion|tiktok|instagram|javascript|typescript|react|node|python|docker|kubernetes|postgres|postgresql|mongodb|graphql|aws|azure|hubtel)/i;

function lowerFirst(value: string): string {
  const firstWord = value.split(/\s+/)[0] ?? "";
  if (PROPER_NOUNS.test(firstWord)) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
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

/** Cut at a word boundary without leaving a dangling ellipsis. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.replace(/\s+\S*$/, "").replace(/[,;\s]+$/, "");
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
  cleaned = cleaned.replace(/[.!?]+$/, "").trim();
  return clip(cleaned, 90);
}

/** "the last 6 years", ready to follow "I have spent". */
function yearsLine(years: number): string {
  if (years <= 0) return "the early part of my career";
  if (years === 1) return "the last year";
  return `the last ${years} years`;
}

const VERB_START =
  /^(?:own|lead|build|drive|ship|grow|redu?ce|cut|improv|scal|rewrit|rebuild|automat|design|launch|deliver|manag|mentor|creat|run|moderni[sz]e|defin|implement|writ|test|review|oversee|coordinat|plan|architect|develop|engineer|maintain|support|analys|analyz|optimis|optimiz|handl|head|exec|establish|spearhead|chair|conduct|produce|shape|turn|make|take|bring|keep|move|raise|lower|increase|decrease|shorten|speed|simplif)/i;

/** True when a phrase can follow "someone needs to …" or "I would …". */
function isVerbPhrase(phrase: string): boolean {
  const first = phrase.trim().split(/\s+/)[0] ?? "";
  return first.length > 1 && VERB_START.test(first);
}

/* ------------------------------------------------------------------ */
/* The storyline: problem, then the scenario that solves it            */
/* ------------------------------------------------------------------ */

const ACTION_VERBS =
  /\b(own|lead|build|drive|ship|grow|redu?ce|cut|improv|scal|rewrit|rebuild|automat|design|launch|deliver|manag|mentor|creat|run|moderni[sz]e|defin)e?s?\b/i;

/** Sentences that say what this hire is there to do, not what the company is. */
const PURPOSE_MARK =
  /\b(?:hire|hiring|looking for|seeking|we need|the role|this role|you will|you'll|responsible for|tasked with|owns? the)\b/i;

/**
 * The job's own words for the problem: "own the merchant dashboard used by
 * 400,000+ businesses". Falls back to any strong action verb.
 */
function purposePhrase(job: RawJob): string | null {
  const all = sentences(job.description);

  for (const sentence of all) {
    if (!PURPOSE_MARK.test(sentence)) continue;
    const match = sentence.match(/\b(?:to|will|who will)\s+([a-z][\w/+.-]*(?:\s+[^.]{0,110})?)/i);
    if (!match) continue;
    let phrase = match[1].replace(/[.!?]+$/, "").trim();
    phrase = phrase.replace(/^(?:be\s+)?responsible for\s+/i, "");
    phrase = phrase.replace(
      /,?\s*(?:and|while)\s+(?:you will|you'?ll|you can|mentor|ship weekly)\b.*$/i,
      ""
    );
    phrase = phrase.replace(/^(?:the|a|an|our|your)\s+/i, "");
    phrase = clip(phrase, 110);
    if (phrase.length > 6) return lowerFirst(phrase);
  }

  // Fallback: a strong action verb, ignoring adjective lookalikes such as
  // "is Ghana's leading platform".
  for (const sentence of all) {
    const match = sentence.match(ACTION_VERBS);
    if (!match || match.index == null) continue;
    const before = sentence.slice(Math.max(0, match.index - 24), match.index);
    if (/\b(?:is|are|was|were|be|been|being)\s*$/i.test(before)) continue;
    let phrase = sentence.slice(match.index).replace(/[.!?]+$/, "").trim();
    phrase = phrase.replace(/^(?:the|a|an|our|your)\s+/i, "");
    phrase = clip(phrase, 110);
    if (phrase.length > 6) return lowerFirst(phrase);
  }

  return null;
}

/** Pick the achievement that overlaps the problem the most. */
function rankAchievements(
  profile: ComposeProfile,
  job: RawJob,
  requirement: string | null,
  matchedSkills: string[]
): { text: string; score: number }[] {
  const items = profile.achievements
    .map((a) => a.replace(/^[-•*]\s*/, "").replace(/[.]+$/, "").trim())
    .filter((a) => a.length > 15);
  if (items.length === 0) return [];

  const purpose = purposePhrase(job) ?? "";
  const haystack = `${job.title} ${job.tags.join(" ")} ${purpose} ${requirement ?? ""} ${matchedSkills.join(
    " "
  )}`.toLowerCase();

  return items
    .map((text) => {
      let score = 0;
      for (const word of text.toLowerCase().split(/[^a-z0-9.+]+/)) {
        if (word.length > 3 && haystack.includes(word)) score += 1;
      }
      return { text: lowerFirst(text), score };
    })
    .sort((a, b) => b.score - a.score);
}

/** Strip a leading "I …" so we can prefix our own subject. */
function asAction(achievement: string): string {
  return lowerFirst(achievement.replace(/^\s*i(?:'m| am| have|'ve)?\s+/i, ""));
}

type TextVariant = Record<Tone, string[]>;
type PhraseVariant = Record<Tone, ((role: string, company: string, purpose: string) => string)[]>;
type OneArgVariant = Record<Tone, ((company: string) => string)[]>;

/**
 * Beat one: the problem the role exists to solve. Every sample opens on the
 * same move, a statement of what the hire is actually there to do.
 */
const OPENING: PhraseVariant = {
  warm: [
    (role, company, purpose) =>
      `The ${role} role at ${company} is open because someone needs to ${purpose}.`,
    (role, company, purpose) =>
      `Reading the ${role} brief at ${company}, the problem underneath it is this: someone needs to ${purpose}.`,
  ],
  direct: [
    (role, company, purpose) => `${company} needs a ${role} who can ${purpose}. That is the job.`,
    (role, company, purpose) =>
      `The ${role} role at ${company} comes down to one problem: someone needs to ${purpose}.`,
  ],
  bold: [
    (role, company, purpose) =>
      `The ${role} role at ${company} is a problem to solve, not a seat to fill: someone needs to ${purpose}.`,
    (role, company, purpose) => `Somebody at ${company} has to ${purpose}. I am built for that.`,
  ],
};

/** Beat two: why that problem is hard, in one line. */
const TENSION: TextVariant = {
  warm: [
    `The gap between a brief like that and the result is usually execution, not intent.`,
    `That is the work, and it is where most teams quietly lose ground.`,
  ],
  direct: [
    `The gap between the brief and the result is usually execution.`,
    `That is where most teams lose ground.`,
  ],
  bold: [
    `Intent is cheap. Execution is the whole game.`,
    `That is the part that decides whether this hire pays off.`,
  ],
};

/** Beat three: a question aimed at the recipient, not a pitch. */
const QUESTION: OneArgVariant = {
  warm: [
    (company) => `How do you see that playing out at ${company} this year?`,
    (company) => `What does that look like on your team right now?`,
  ],
  direct: [
    (company) => `Is that the problem you are trying to solve at ${company}?`,
    (company) => `How are you handling that at ${company} today?`,
  ],
  bold: [
    (company) => `Is that the problem ${company} is hiring to solve?`,
    (company) => `Where is that breaking down at ${company} right now?`,
  ],
};

/** The bridge line, kept verbatim from the samples. */
const BRIDGE = "This is where I come in.";

const CTA: OneArgVariant = {
  warm: [
    (company) => `Would you be open to a quick chat about how I can support ${company}?`,
    (company) => `Would you be free for a short call this week to talk about ${company} and where I could fit?`,
  ],
  direct: [
    (company) => `Would you be open to a short conversation about how I can support ${company}?`,
    (company) => `If this sounds like the person you want, I am free most afternoons for a call.`,
  ],
  bold: [
    (company) => `Give me 20 minutes and you will know if I am the one for ${company}.`,
    (company) => `Would you be open to a quick chat about the ${company} team and the problem you are hiring to solve?`,
  ],
};

/** Follow-ups close on the same persistence note the samples use. */
const PERSIST: TextVariant = {
  warm: [`If the timing is not right, a one-line reply still helps.`],
  direct: [`If the timing is wrong, a one-line reply still helps.`],
  bold: [`I hope you can appreciate the persistence. If I do not hear back, I cannot promise I will not try again.`],
};

/**
 * Thin postings have no sentence that says what the hire is there to do, only a
 * requirement list. The follow-on line is different in that case, because "the
 * gap between brief and result" would not follow from "3+ years with Node.js".
 */
const TENSION_FALLBACK: TextVariant = {
  warm: [`The gap between a brief like that and the result is usually execution, not intent.`],
  direct: [`The gap between the brief and the result is usually execution.`],
  bold: [`That is the part that decides whether this hire pays off.`],
};

function openingParagraph(
  job: RawJob,
  purpose: string | null,
  requirement: string | null,
  tone: Tone,
  seed: number
): string {
  const role = job.title;
  const company = job.company;

  const runnable = purpose && isVerbPhrase(purpose) ? purpose : null;
  const clean = requirement ? cleanRequirement(requirement) : "";
  const verbRequirement = clean.length > 6 && isVerbPhrase(clean) ? clean : null;

  let problem: string;
  let tension: string;
  if (runnable ?? verbRequirement) {
    problem = pick(OPENING[tone], seed)(role, company, runnable ?? verbRequirement!);
    tension = pick(TENSION[tone], seed);
  } else if (clean.length > 6) {
    problem = `The ${role} brief at ${company} is specific: ${clean}.`;
    tension = pick(TENSION_FALLBACK[tone], seed);
  } else {
    problem = `I read the ${role} brief at ${company} twice, and it points at a problem I do my best work on.`;
    tension = pick(TENSION_FALLBACK[tone], seed);
  }

  return `${problem} ${tension} ${pick(QUESTION[tone], seed)(company)}`;
}

/** "I am a …" — who the candidate is, what they focus on, and what that buys. */
function positioningLine(profile: ComposeProfile, job: RawJob): string {
  const skills = profile.skills.slice(0, 3);
  const years = `I have spent ${yearsLine(profile.yearsExperience)} doing this kind of work`;
  const benefit = `I work as an embedded part of the team, so ${job.company} gets the result without adding headcount.`;

  // The job title is never a headline. Without one, lead with the skills.
  if (profile.headline) {
    const focus = skills.length ? `My focus spans ${list(skills)}.` : "";
    return sanitize(`I am a ${profile.headline}. ${focus} ${years}, and ${benefit}`).trim();
  }
  if (skills.length) {
    return sanitize(`I work across ${list(skills)}. ${years}, and ${benefit}`).trim();
  }
  const lead = years.charAt(0).toUpperCase() + years.slice(1);
  return sanitize(`${lead}, and ${benefit}`).trim();
}

/** "I've built …" — the proof, then the coverage, then the portfolio. */
function proofLine(
  profile: ComposeProfile,
  job: RawJob,
  requirement: string | null,
  matchedSkills: string[]
): string {
  const ranked = rankAchievements(profile, job, requirement, matchedSkills);
  const top = ranked[0]?.text ?? null;
  const second = ranked[1]?.text ?? null;

  const evidence = top
    ? second && second !== top
      ? `At my last job I ${top}. I also ${asAction(second)}.`
      : `At my last job I ${top}.`
    : `I have not done exactly that, and I would not pretend otherwise. I have spent ${yearsLine(
        profile.yearsExperience
      )} doing work I can point at.`;

  const coverage = matchedSkills.length
    ? matchedSkills
    : profile.skills.slice(0, 3);
  const covers = coverage.length ? `My experience covers ${list(coverage)}.` : "";

  const portfolio = profile.portfolioUrl ? `My portfolio at ${profile.portfolioUrl} shows the work.` : "";

  return [evidence, covers, portfolio].filter(Boolean).join(" ");
}

function differentiator(profile: ComposeProfile, job: RawJob): string {
  if (job.remote) {
    return `I work from ${profile.location} (GMT), so West African and European hours both work.`;
  }
  return `I am based in ${profile.location} and can work on-site without relocating.`;
}

function signoff(profile: ComposeProfile): string {
  return `Warm regards,\n${profile.fullName ?? "Adwuma"}`;
}

/**
 * The samples all carry a concept for a subject rather than a job title. Ours
 * keeps the shape but names the role and company, so the recipient is never
 * guessing what the mail is.
 */
function subjectLine(job: RawJob, seed: number): string {
  const role = job.title;
  const company = job.company;
  return pick(
    [
      `The execution gap in the ${role} role at ${company}`,
      `Where the ${role} role at ${company} usually stalls`,
      `What the ${role} role at ${company} is hiring for`,
      `The ${role} brief at ${company}, and the problem underneath it`,
    ],
    seed
  );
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
  const requirement = matchedReqs[0] ?? extractRequirements(job.description)[0] ?? null;
  const ranked = rankAchievements(profile, job, requirement, matchedSkills);
  const purpose = purposePhrase(job);
  const solved = (ranked[0]?.score ?? 0) > 0;

  const hooks: string[] = [];
  if (purpose) hooks.push("opened with the problem the role exists to solve");
  if (solved) hooks.push("proved it with a past result, not a claim");
  else hooks.push("named a scenario they can run, without overclaiming");
  if (matchedReqs.length) hooks.push("answered a stated requirement directly");

  const greetingName = recipientGreeting(job);
  const opening = openingParagraph(job, purpose, requirement, tone, seed);
  const positioning = positioningLine(profile, job);
  const proof = proofLine(profile, job, requirement, matchedSkills);
  const subject = subjectLine(job, seed);
  const attachLine = options.attachCv ? "My CV is attached." : null;

  if (kind === "followup") {
    const role = job.title;
    const cta = pick(CTA[tone], seed)(job.company);
    const parts = [
      `Hi ${greetingName},`,
      "",
      `I wanted to follow up on the note I sent 5 days ago about the ${role} role at ${job.company}.`,
      "",
      opening,
      "",
      BRIDGE,
      "",
      positioning,
      "",
      proof,
      "",
      `${cta} ${pick(PERSIST[tone], seed)}`,
    ];
    if (attachLine) parts.push("", attachLine);
    parts.push("", signoff(profile));

    const body = sanitize(parts.join("\n"));
    return {
      subject: `Following Up: ${subject}`,
      body,
      wordCount: body.split(/\s+/).filter(Boolean).length,
      hooks,
    };
  }

  const cta = pick(CTA[tone], seed)(job.company);
  // The samples carry no location line. Ours keeps it for on-site roles, where
  // being in Accra is the answer to a question the employer was about to ask.
  const location = job.remote ? null : differentiator(profile, job);

  const parts = [
    `Hi ${greetingName},`,
    "",
    opening,
    "",
    BRIDGE,
    "",
    positioning,
    "",
    proof,
    "",
    cta,
  ];
  if (location) parts.push("", location);
  if (attachLine) parts.push("", attachLine);
  parts.push("", signoff(profile));

  const body = sanitize(parts.join("\n"));
  return {
    subject,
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
  target: LlmTarget
): Promise<ComposeResult> {
  const messages = [
    {
      role: "system",
      content:
        "You rewrite job-application cold emails so they read like a thoughtful human wrote them. " +
        "Keep this exact shape: a greeting, an opening that states the problem the role exists to solve and ends with a question aimed at the recipient, the line \"This is where I come in.\", a short positioning paragraph, a proof paragraph naming real results, and one closing question. " +
        "Keep every concrete fact (names, skills, numbers, links, company specifics). " +
        "No em dashes and no en dashes: use a comma or a full stop instead. " +
        "Ban generic filler: passionate, dynamic, results-driven, hard-working, self-starter, detail-oriented, team player, go-getter, leverage, utilize, synergy, world-class, cutting-edge, state-of-the-art, fast-paced, mission-driven, renowned, leading, perfect fit, ideal candidate, proven track record, think outside the box, hit the ground running, move the needle, excited to, thrilled to, I believe, I think, just, really, very, actually. " +
        "Prefer concrete verbs and real numbers over adjectives. " +
        "Keep it under 240 words, plain text, no headings, no bullet points, no emoji. " +
        'Return JSON: {"subject": string, "body": string}.',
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
  ];

  const call = async (withJsonMode: boolean) => {
    const res = await fetch(`${target.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${target.apiKey}`,
      },
      body: JSON.stringify({
        model: target.model,
        temperature: 0.7,
        messages,
        ...(withJsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").trim();
      throw new Error(`${target.name} responded ${res.status}${body ? ` ${truncate(body, 160)}` : ""}`);
    }
    return res.json();
  };

  let data: any;
  try {
    data = await call(true);
  } catch (error) {
    // Some gateways reject response_format on free models. Retry once without
    // it before giving up.
    if (!(error instanceof Error) || !/responded 4\d\d/.test(error.message)) throw error;
    data = await call(false);
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error(`${target.name} returned an empty response`);
  const parsed = JSON.parse(content) as { subject?: string; body?: string };
  const body = sanitize(parsed.body ?? draft.body);
  return {
    subject: scrubDashes((parsed.subject ?? draft.subject).trim()),
    body,
    wordCount: body.split(/\s+/).filter(Boolean).length,
    hooks: [...draft.hooks, "polished by AI"],
  };
}
