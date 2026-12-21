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

const PROBLEMS: PhraseVariant = {
  warm: [
    (role, company, purpose) =>
      `The ${role} role at ${company} is open because someone needs to ${purpose}.`,
    (role, company, purpose) =>
      `Reading the ${role} brief at ${company}, the problem underneath it is this: someone needs to ${purpose}.`,
    (role, company, purpose) =>
      `The ${role} role at ${company} exists because someone has to ${purpose}.`,
  ],
  direct: [
    (role, company, purpose) => `${company} needs a ${role} who can ${purpose}. That is the job.`,
    (role, company, purpose) =>
      `The ${role} role at ${company} comes down to one problem: someone needs to ${purpose}.`,
  ],
  bold: [
    (role, company, purpose) =>
      `The ${role} role at ${company} is a problem to solve, not a seat to fill: someone needs to ${purpose}.`,
    (role, company, purpose) => `Somebody at ${company} has to ${purpose}. I want that somebody to be me.`,
  ],
};

const PAST_LEAD: TextVariant = {
  warm: ["I have been in that seat.", "I have run this play before.", "That is familiar ground."],
  direct: ["I have done this before.", "This is not new to me."],
  bold: ["I have already solved this.", "I have done this, and I can do it again."],
};

const CAPABILITY_LEAD: TextVariant = {
  warm: ["I have not done exactly that, and I would not pretend otherwise."],
  direct: ["I have not done exactly that."],
  bold: ["I have not done exactly that. I am still the person for it."],
};

const PAYOFF: OneArgVariant = {
  warm: [
    (company) => `That is the scenario I would bring to ${company}.`,
    (company) => `I would bring the same approach to ${company}.`,
  ],
  direct: [
    (company) => `That is the scenario I would bring to ${company}.`,
    (company) => `The same approach would work at ${company}.`,
  ],
  bold: [
    (company) => `That is what I would do at ${company}.`,
    (company) => `Imagine that running at ${company}.`,
  ],
};

/** Used when the scenario is a real past result. */
const TRANSFER: OneArgVariant = {
  warm: [
    (company) => `That is the shape of the problem at ${company}, and it is the work I want to do next.`,
    (company) => `If that is the problem you are trying to solve, I would like to be the person who solves it.`,
  ],
  direct: [
    (company) => `That is the problem you have. I have solved it before.`,
    (company) => `If the problem at ${company} looks like that, I am your person.`,
  ],
  bold: [
    (company) => `That is the problem at ${company}. I have solved it once already.`,
    () => `I know this problem. I have lived it.`,
  ],
};

/** Used when the scenario is a capability the candidate has not shipped yet. */
const TRANSFER_CAPABILITY: OneArgVariant = {
  warm: [
    (company) => `That is the shape of the problem at ${company}, and it is the work I want to do next.`,
    (company) => `If that is the problem you are trying to solve, I would like a shot at it.`,
  ],
  direct: [
    (company) => `That is the problem you have. Here is how I would start on it.`,
    (company) => `If the problem at ${company} looks like that, I would like a shot at it.`,
  ],
  bold: [
    (company) => `That is the problem at ${company}. I have not solved it yet, but I know how I would start.`,
    () => `I know how this problem starts, and I know how it ends.`,
  ],
};

const CTA: TextVariant = {
  warm: [
    `If that sounds like the person you want, I am free most afternoons for a short call.`,
    `Happy to send a one-page summary of the work if that is easier than a call.`,
  ],
  direct: [
    `If this is a fit, let's talk this week. If not, a one-line reply still helps.`,
    `I can send a one-page summary of the work today if that helps you decide.`,
  ],
  bold: [
    `Give me 20 minutes and you will know if I am the one.`,
    `If you want someone who ships rather than someone who interviews well, I am that person.`,
  ],
};

function problemFrame(
  job: RawJob,
  requirement: string | null,
  tone: Tone,
  seed: number
): string {
  const role = job.title;
  const company = job.company;

  const purpose = purposePhrase(job);
  if (purpose && isVerbPhrase(purpose)) {
    const variant = pick(PROBLEMS[tone], seed);
    return variant(role, company, purpose);
  }

  const clean = requirement ? cleanRequirement(requirement) : "";
  if (clean.length > 6 && isVerbPhrase(clean)) {
    const variant = pick(PROBLEMS[tone], seed);
    return variant(role, company, clean);
  }

  if (clean.length > 6) {
    return `The ${role} role at ${company} is open, and the brief is specific: ${clean}.`;
  }
  return `I read the ${role} brief at ${company} twice. The problem it points at is the kind I do my best work on.`;
}

function scenarioArc(
  profile: ComposeProfile,
  job: RawJob,
  requirement: string | null,
  matchedSkills: string[],
  tone: Tone,
  seed: number
): string {
  const company = job.company;
  const ranked = rankAchievements(profile, job, requirement, matchedSkills);
  const top = ranked[0]?.text ?? null;
  const relevant = ranked[0]?.score ?? 0;

  if (top && relevant > 0) {
    const lead = pick(PAST_LEAD[tone], seed);
    const payoff = pick(PAYOFF[tone], seed);
    return `${lead} At my last job I ${top}. ${payoff(company)}`;
  }

  const capabilityLead = pick(CAPABILITY_LEAD[tone], seed);

  const clean = requirement ? cleanRequirement(requirement) : "";
  const purpose = purposePhrase(job);
  const runnable = purpose && isVerbPhrase(purpose) ? purpose : isVerbPhrase(clean) ? clean : null;

  if (top) {
    const scenario = runnable
      ? `Here is the scenario I would run: I would ${runnable}.`
      : `Here is the scenario I would run, and I would rather walk you through it than claim it in writing.`;
    return `${capabilityLead} At my last job I ${top}. The method carries over. ${scenario}`;
  }

  const skills = profile.skills.slice(0, 3);
  if (runnable) {
    const evidence = skills.length
      ? `I have spent ${yearsLine(profile.yearsExperience)} working with ${list(skills)}.`
      : `I have spent ${yearsLine(profile.yearsExperience)} doing work I can point at.`;
    return `${capabilityLead} Here is the scenario I would run: I would ${runnable}. ${evidence}`;
  }

  return `${capabilityLead} I have spent ${yearsLine(
    profile.yearsExperience
  )} doing work I can point at, and I would rather show you one project than describe ten.`;
}

function differentiator(profile: ComposeProfile, job: RawJob): string {
  if (job.remote) {
    return `I work from ${profile.location} (GMT), so West African and European hours both work.`;
  }
  return `I am based in ${profile.location} and can work on-site without relocating.`;
}

function callToAction(tone: Tone, seed: number): string {
  return pick(CTA[tone], seed);
}

function transferLine(tone: Tone, job: RawJob, seed: number, solved: boolean): string {
  const table = solved ? TRANSFER : TRANSFER_CAPABILITY;
  return pick(table[tone], seed)(job.company);
}

function signoff(profile: ComposeProfile, seed: number): string {
  const name = profile.fullName ?? "Adwuma";
  const options = ["Best,", "Cheers,", "Thanks,", "Talk soon,"];
  return `${pick(options, seed)}\n${name}`;
}

function subject(job: RawJob, seed: number): string {
  const role = job.title;
  const company = job.company;
  const variants = [
    `${role} at ${company}: the problem I would walk into`,
    `${role} at ${company}, and a scenario from my last role`,
    `What I would do in the first month as your ${role}`,
    `The ${role} role at ${company}`,
    `${role} at ${company}`,
  ];
  const chosen = pick(variants, seed);
  return chosen.charAt(0).toUpperCase() + chosen.slice(1);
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

  const hooks: string[] = [];
  if (purpose) hooks.push("opened with the problem the role exists to solve");
  if ((ranked[0]?.score ?? 0) > 0) hooks.push("told a past scenario that matches the problem");
  else hooks.push("named a scenario they can run, without overclaiming");
  if (matchedReqs.length) hooks.push("answered a stated requirement directly");

  if (kind === "followup") {
    const name = recipientGreeting(job);
    const role = job.title;
    const days = 5;
    const top = ranked[0]?.text ?? null;
    const recall = top
      ? `The short version: at my last job I ${top}.`
      : `The short version: I have spent ${yearsLine(
          profile.yearsExperience
        )} doing work I can point at, and I would rather show you one project than describe ten.`;

    const body = sanitize(
      [
        `Hi ${name},`,
        "",
        `Following up on the note I sent ${days} days ago about the ${role} role at ${job.company}.`,
        "",
        recall,
        "",
        `If the timing is not right, a one-line reply still helps. I am tracking a few other roles and I would rather know either way.`,
        "",
        signoff(profile, seed),
      ].join("\n")
    );
    return {
      subject: `Re: ${subject(job, seed)}`,
      body,
      wordCount: body.split(/\s+/).filter(Boolean).length,
      hooks,
    };
  }

  const greetingName = recipientGreeting(job);
  const problem = problemFrame(job, requirement, tone, seed);
  const scenario = scenarioArc(profile, job, requirement, matchedSkills, tone, seed);
  const transfer = transferLine(tone, job, seed, (ranked[0]?.score ?? 0) > 0);
  const cta = callToAction(tone, seed);
  const location = differentiator(profile, job);
  const attachLine = options.attachCv ? "My CV is attached." : null;
  const ps =
    profile.portfolioUrl && seed % 2 === 0
      ? `P.S. ${profile.portfolioUrl} has the two projects I am proudest of.`
      : null;

  const parts = [
    `Hi ${greetingName},`,
    "",
    problem,
    "",
    scenario,
    "",
    transfer,
    "",
    cta,
    "",
    location,
  ];
  if (attachLine) parts.push("", attachLine);
  if (ps) parts.push("", ps);
  parts.push("", signoff(profile, seed));

  const body = sanitize(parts.join("\n"));
  return {
    subject: subject(job, seed),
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
        "Keep the storyline: first the problem the role exists to solve, then a concrete scenario from the candidate's past (or a scenario they can run), then a short close. " +
        "Keep every concrete fact (names, skills, numbers, links, company specifics). " +
        "No em dashes and no en dashes: use a comma or a full stop instead. " +
        "Ban generic filler: passionate, dynamic, results-driven, hard-working, self-starter, detail-oriented, team player, go-getter, leverage, utilize, synergy, world-class, cutting-edge, state-of-the-art, fast-paced, mission-driven, renowned, leading, perfect fit, ideal candidate, proven track record, think outside the box, hit the ground running, move the needle, excited to, thrilled to, I believe, I think, just, really, very, actually. " +
        "Prefer concrete verbs and real numbers over adjectives. " +
        "Keep it under 140 words, plain text, no headings, no bullet points, no emoji. " +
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
