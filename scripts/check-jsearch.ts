import { parseJSearchJob } from "../src/lib/jobs";

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  if (actual !== expected) {
    failures++;
    console.log(`FAIL ${label}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(expected)}`);
  }
};

// A realistic search-v2 result.
const v2 = {
  job_id: "1234567",
  employer_name: "Andela",
  employer_website: "https://andela.com",
  job_employment_type: "FULL_TIME",
  job_title: "Senior Backend Engineer",
  job_description: "<p>Build payment rails.</p>",
  job_city: "Chicago",
  job_country: "us",
  job_is_remote: false,
  job_apply_link: "https://andela.com/apply",
  job_posted_at_datetime_utc: "2026-12-18T09:00:00.000Z",
  job_required_skills: ["Node.js", "PostgreSQL", "AWS"],
  job_salary: "USD 90k - 120k per year",
};

const job = parseJSearchJob(v2);
check("title", job.title, "Senior Backend Engineer");
check("company", job.company, "Andela");
check("companyUrl", job.companyUrl, "https://andela.com");
check("country uppercased", job.country, "US");
check("location", job.location, "Chicago, US");
check("employment type label", job.employmentType, "Full-time");
check("remote", job.remote, false);
check("apply link", job.url, "https://andela.com/apply");
check("description stripped", job.description, "Build payment rails.");
check("tags", job.tags.join("|"), "Node.js|PostgreSQL|AWS");
check("salary", job.salary, "USD 90k - 120k per year");
check("postedAt", job.postedAt, "2026-12-18T09:00:00.000Z");
check("externalId", job.externalId, "jsearch:1234567");

// Epoch seconds, lowercase country, object-shaped skills, no city.
const epoch = parseJSearchJob({
  job_id: "999",
  employer_name: "Hubtel",
  job_title: "Product Designer",
  job_country: "gh",
  job_required_skills: { skills: ["Figma", "Prototyping"] },
  job_posted_at: 1760000000,
});
check("epoch converted", epoch.postedAt, new Date(1760000000 * 1000).toISOString());
check("skills object unwrapped", epoch.tags.join("|"), "Figma|Prototyping");
check("no city falls back to country", epoch.location, "GH");
check("unknown employment type kept", parseJSearchJob({ job_employment_type: "HYBRID" }).employmentType, "HYBRID");

// Remote detection from the description.
const remote = parseJSearchJob({
  job_id: "r1",
  employer_name: "Doist",
  job_title: "Writer",
  job_description: "This is a fully remote role.",
  job_country: "us",
});
check("remote from description", remote.remote, true);

// Missing fields must not throw.
const bare = parseJSearchJob({});
check("bare company", bare.company, "Unknown");
check("bare description", bare.description, "");
check("bare url", bare.url, "");
check("bare postedAt", bare.postedAt, undefined);

console.log(`\nJSearch parser failures: ${failures}`);
if (failures > 0) process.exit(1);
