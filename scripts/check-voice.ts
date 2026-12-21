import { analyzeCv } from "../src/lib/cv";
import { composeEmail } from "../src/lib/email";
import { searchSampleBoard, searchJobs } from "../src/lib/jobs";
import type { RawJob } from "../src/lib/jobs";

const cv = `Ama Serwaa Mensah
Senior Frontend Engineer
Accra, Ghana
ama.serwaa@example.com +233 24 000 0000

SUMMARY
Frontend engineer with 6 years of experience building React and TypeScript products for fintech and logistics startups.

EXPERIENCE
Senior Frontend Engineer - Hubtel, Accra
2021 - Present
Led the rebuild of the merchant dashboard used by 120,000 businesses, cutting load time by 43%.
Mentored 3 junior engineers and introduced a Tailwind CSS design system.

Frontend Engineer - Farmerline, Accra
2018 - 2021
Built offline-first React Native and React web tools for 40,000 smallholder farmers.
Increased activation by 28% through a simpler onboarding flow.

SKILLS
React, TypeScript, JavaScript, Next.js, Tailwind CSS, Node.js, GraphQL, PostgreSQL, AWS, Docker, Figma

EDUCATION
BSc Computer Science - Kwame Nkrumah University of Science and Technology (KNUST)
`;

const analysis = analyzeCv(cv);
const profile = {
  fullName: analysis.name,
  headline: analysis.headline,
  location: "Accra, Ghana",
  yearsExperience: analysis.yearsExperience,
  skills: analysis.skills,
  portfolioUrl: "https://amaservaa.dev",
  achievements: analysis.achievements,
};

const BANNED = [
  "—", "–", "---",
  "passionate", "hard-working", "hardworking", "self-starter", "results-driven",
  "dynamic", "leverage", "utilize", "utilise", "synergy", "world-class",
  "cutting-edge", "state-of-the-art", "fast-paced", "mission-driven", "renowned",
  "leading", "perfect fit", "ideal candidate", "proven track record",
  "think outside the box", "hit the ground running", "move the needle",
  "excited to", "thrilled to", "i believe", "i think", "just ", "really ",
  "very ", "actually", "genuinely", "truly", "extremely", "opportunity",
];

const jobs: RawJob[] = [
  ...searchSampleBoard({ keywords: [], jobType: "remote", limit: 20 }),
  ...searchSampleBoard({ keywords: ["nursing"], jobType: "onsite", limit: 5 }),
  ...searchSampleBoard({ keywords: ["react"], jobType: "remote", limit: 5 }),
];

let failures = 0;
let checked = 0;
const seen = new Set<string>();

for (const job of jobs) {
  if (seen.has(job.externalId)) continue;
  seen.add(job.externalId);
  for (const tone of ["warm", "direct", "bold"] as const) {
    for (const kind of ["application", "followup"] as const) {
      const email = composeEmail(profile, job, { tone, kind, seed: checked });
      checked++;
      const lower = email.body.toLowerCase();
      for (const word of BANNED) {
        if (lower.includes(word)) {
          failures++;
          console.log(`FAIL [${word}] ${job.company} / ${tone} / ${kind}`);
          console.log(email.body);
          console.log("---");
        }
      }
      if (email.wordCount > 170) {
        failures++;
        console.log(`FAIL [${email.wordCount} words] ${job.company} / ${tone} / ${kind}`);
      }
      if (/[—–]/.test(email.subject)) {
        failures++;
        console.log(`FAIL [dash in subject] ${email.subject}`);
      }
    }
  }
}

console.log(`\nChecked ${checked} emails across ${seen.size} jobs. Failures: ${failures}`);

// A profile with no achievements must still produce a capability scenario.
const bare = { ...profile, achievements: [] };
const capability = composeEmail(bare, jobs[0], { tone: "warm" });
console.log("\n=== NO-ACHIEVEMENT PROFILE ===");
console.log(capability.body);

// A profile with no skills at all.
const empty = { ...bare, skills: [], headline: null, yearsExperience: 0 };
console.log("\n=== EMPTY PROFILE ===");
console.log(composeEmail(empty, jobs[0], { tone: "direct" }).body);

// A job with a thin description.
const thin: RawJob = {
  externalId: "thin:1",
  source: "adwuma-board",
  title: "Backend Engineer",
  company: "Noirfinance",
  description: "We are hiring a backend engineer. Requirements: 3+ years with Node.js.",
  tags: [],
  remote: true,
  url: "https://noirfinance.com/careers",
};
console.log("\n=== THIN JOB ===");
console.log(composeEmail(profile, thin, { tone: "bold" }).body);

async function main() {
// Live provider shape (may be unreachable in the sandbox).
const live = await searchJobs({ keywords: ["react"], jobType: "remote", limit: 3 }).catch(() => []);
const liveOk = await searchJobs({ keywords: ["design"], jobType: "remote", limit: 3 }).catch(() => []);
console.log(`\nLive providers reachable: remotive=${live.length} remoteok=${liveOk.length}`);
for (const job of [...live, ...liveOk]) {
  console.log(`\n=== LIVE: ${job.title} @ ${job.company} ===`);
  console.log(composeEmail(profile, job, { tone: "warm" }).body);
}
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
