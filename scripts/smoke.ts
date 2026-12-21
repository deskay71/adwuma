import { analyzeCv } from "../src/lib/cv";
import { composeEmail } from "../src/lib/email";
import { scoreJob } from "../src/lib/match";
import { searchSampleBoard } from "../src/lib/jobs";
import type { RawJob } from "../src/lib/jobs";

const cv = `Ama Serwaa Mensah
Senior Frontend Engineer
Accra, Ghana
ama.serwaa@example.com +233 24 000 0000

SUMMARY
Frontend engineer with 6 years of experience building React and TypeScript products for fintech and logistics startups.

EXPERIENCE
Senior Frontend Engineer — Hubtel, Accra
2021 - Present
Led the rebuild of the merchant dashboard used by 120,000 businesses, cutting load time by 43%.
Mentored 3 junior engineers and introduced a Tailwind CSS design system.

Frontend Engineer — Farmerline, Accra
2018 - 2021
Built offline-first React Native and React web tools for 40,000 smallholder farmers.
Increased activation by 28% through a simpler onboarding flow.

SKILLS
React, TypeScript, JavaScript, Next.js, Tailwind CSS, Node.js, GraphQL, PostgreSQL, AWS, Docker, Figma, Agile, Project management

EDUCATION
BSc Computer Science — Kwame Nkrumah University of Science and Technology (KNUST)
Diploma in Agile Project Management
`;

const analysis = analyzeCv(cv);
console.log("=== CV ANALYSIS ===");
console.log(JSON.stringify({ ...analysis, skills: analysis.skills.slice(0, 12) }, null, 2));

const job: RawJob = {
  externalId: "sample:1",
  source: "adwuma-board",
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
  postedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
};

const matchInput = {
  keywords: ["React", "Frontend Engineer", "TypeScript"],
  skills: analysis.skills,
  jobType: "remote" as const,
  cvText: cv,
};

console.log("\n=== MATCH (wants remote, job is on-site) ===");
console.log(scoreJob(job, matchInput));

console.log("\n=== MATCH (wants on-site) ===");
console.log(scoreJob(job, { ...matchInput, jobType: "onsite" }));

const profile = {
  fullName: analysis.name,
  headline: analysis.headline,
  location: "Accra, Ghana",
  yearsExperience: analysis.yearsExperience,
  skills: analysis.skills,
  portfolioUrl: "https://amaservaa.dev",
  achievements: analysis.achievements,
};

const BANNED_VOICE = [
  "\u2014", "\u2013", "---",
  "passionate", "hard-working", "hardworking", "self-starter", "results-driven",
  "dynamic", "leverage", "utilize", "utilise", "synergy", "world-class",
  "cutting-edge", "state-of-the-art", "fast-paced", "mission-driven", "renowned",
  "perfect fit", "ideal candidate", "proven track record", "move the needle",
  "excited to", "thrilled to", "i believe", "i think", "opportunity",
];

let voiceFailures = 0;
const guard = (label: string, email: { subject: string; body: string; wordCount: number }) => {
  const haystack = `${email.subject}\n${email.body}`.toLowerCase();
  for (const word of BANNED_VOICE) {
    if (haystack.includes(word)) {
      voiceFailures++;
      console.log(`VOICE FAIL [${word}] in ${label}`);
    }
  }
  if (/[\u2014\u2013]/.test(email.body)) {
    voiceFailures++;
    console.log(`VOICE FAIL [dash] in ${label}`);
  }
  if (email.wordCount > 260) {
    voiceFailures++;
    console.log(`VOICE FAIL [${email.wordCount} words] in ${label}`);
  }
};

for (const tone of ["warm", "direct", "bold"] as const) {
  console.log(`\n=== EMAIL (${tone}) ===`);
  const email = composeEmail(profile, job, { tone });
  guard(`${tone} application`, email);
  console.log("SUBJECT:", email.subject);
  console.log(email.body);
  console.log(`[${email.wordCount} words]`);
}

const followUp = composeEmail(profile, job, { tone: "warm", kind: "followup" });
guard("follow-up", followUp);
console.log("\n=== FOLLOW-UP ===");
console.log(followUp.body);

console.log("\n=== SAMPLE BOARD (keyword: nursing) ===");
const board = searchSampleBoard({ keywords: ["nursing"], jobType: "onsite", limit: 4 });
console.log(board.map((j) => `${j.title} @ ${j.company} (${j.remote ? "remote" : "onsite"})`));

console.log(`\nVoice failures: ${voiceFailures}`);
if (voiceFailures > 0) process.exit(1);
