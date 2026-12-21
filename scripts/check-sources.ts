import { jsearchRows, parseHimalayasJob, parseJobicyJob } from "../src/lib/jobs";

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  if (actual !== expected) {
    failures++;
    console.log(`FAIL ${label}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(expected)}`);
  }
};

/* JSearch response envelopes ------------------------------------------------- */
check("v2 array body", jsearchRows({ data: [{ a: 1 }] }).length, 1);
check("v2 nested jobs body", jsearchRows({ data: { jobs: [{ a: 1 }, { a: 2 }] } }).length, 2);
check("v2 bare jobs body", jsearchRows({ jobs: [{ a: 1 }] }).length, 1);
check("v2 bare array body", jsearchRows([{ a: 1 }]).length, 1);
check("v2 empty body", jsearchRows({ data: { cursor: "x" } }).length, 0);
check("v2 null body", jsearchRows(null).length, 0);

/* Himalayas ------------------------------------------------------------------ */
const himalayas = parseHimalayasJob(
  {
    guid: "abc-123",
    title: "Senior Frontend Engineer",
    companyName: "Linear",
    employmentType: "Full Time",
    locationRestrictions: ["Ghana", "Nigeria"],
    timezoneRestrictions: ["UTC+0"],
    categories: ["Engineering", "Frontend"],
    description: "<p>Own the editor.</p>",
    minSalary: 90000,
    maxSalary: 130000,
    salaryPeriod: "annual",
    currency: "USD",
    pubDate: 1760000000,
    applicationLink: "https://linear.app/careers/abc",
  },
  0
);

check("himalayas title", himalayas.title, "Senior Frontend Engineer");
check("himalayas company", himalayas.company, "Linear");
check("himalayas location", himalayas.location, "Ghana, Nigeria");
check("himalayas country", himalayas.country, "Ghana, Nigeria");
check("himalayas remote", himalayas.remote, true);
check("himalayas employment", himalayas.employmentType, "Full Time");
check("himalayas apply link kept", himalayas.url, "https://linear.app/careers/abc");
check("himalayas description stripped", himalayas.description, "Own the editor.");
check("himalayas salary", himalayas.salary, "90000 130000 USD");
check("himalayas tags", himalayas.tags.join("|"), "Engineering|Frontend");
check("himalayas postedAt", himalayas.postedAt, new Date(1760000000 * 1000).toISOString());

const himalayasWorldwide = parseHimalayasJob(
  { guid: "w1", title: "Designer", companyName: "Acme", locationRestrictions: [] },
  0
);
check("himalayas worldwide location", himalayasWorldwide.location, "Worldwide");
check("himalayas no salary", himalayasWorldwide.salary, undefined);
check("himalayas fallback url", himalayasWorldwide.url, "https://himalayas.app/jobs/w1");

/* Jobicy --------------------------------------------------------------------- */
const jobicy = parseJobicyJob(
  {
    id: 991,
    jobTitle: "Backend Engineer",
    companyName: "Doist",
    jobGeo: "Europe",
    jobType: ["Full-Time"],
    jobIndustry: ["Software Engineering"],
    jobDescription: "<p>Build the sync engine.</p>",
    salaryMin: 80000,
    salaryMax: 110000,
    salaryCurrency: "EUR",
    salaryPeriod: "yearly",
    pubDate: "2026-12-19T09:00:00Z",
    url: "https://jobicy.com/jobs/backend-engineer",
  },
  0
);

check("jobicy title", jobicy.title, "Backend Engineer");
check("jobicy company", jobicy.company, "Doist");
check("jobicy location", jobicy.location, "Europe");
check("jobicy country", jobicy.country, "Europe");
check("jobicy remote", jobicy.remote, true);
check("jobicy employment", jobicy.employmentType, "Full-Time");
check("jobicy url", jobicy.url, "https://jobicy.com/jobs/backend-engineer");
check("jobicy description", jobicy.description, "Build the sync engine.");
check("jobicy salary", jobicy.salary, "80000 110000 EUR yearly");
check("jobicy tags", jobicy.tags.join("|"), "Software Engineering");
check("jobicy postedAt", jobicy.postedAt, "2026-12-19T09:00:00Z");

const jobicyAnywhere = parseJobicyJob({ id: 5, jobTitle: "Support", companyName: "X", jobGeo: "Anywhere" }, 0);
check("jobicy anywhere country", jobicyAnywhere.country, "Worldwide");
check("jobicy anywhere location", jobicyAnywhere.location, "Anywhere");
check("jobicy no salary", jobicyAnywhere.salary, undefined);
check("jobicy no tags", jobicyAnywhere.tags.join("|"), "");

const jobicyBare = parseJobicyJob({}, 0);
check("jobicy bare company", jobicyBare.company, "Unknown");
check("jobicy bare location", jobicyBare.location, "Worldwide");
check("jobicy bare description", jobicyBare.description, "");

console.log(`\nSource parser failures: ${failures}`);
if (failures > 0) process.exit(1);
