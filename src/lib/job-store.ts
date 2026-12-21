import type { RawJob } from "./jobs";
import type { Job } from "./types";

export async function upsertJob(supabase: any, job: RawJob): Promise<string | null> {
  const payload = {
    external_id: job.externalId,
    source: job.source,
    title: job.title,
    company: job.company,
    company_url: job.companyUrl ?? null,
    location: job.location ?? null,
    country: job.country ?? null,
    remote: job.remote,
    employment_type: job.employmentType ?? null,
    url: job.url,
    description: job.description,
    salary: job.salary ?? null,
    tags: job.tags,
  };

  const { data, error } = await supabase
    .from("jobs")
    .upsert(payload, { onConflict: "source,external_id" })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export function rawJobToJob(row: any): Job {
  return {
    id: row.id,
    external_id: row.external_id,
    source: row.source,
    title: row.title,
    company: row.company,
    company_url: row.company_url,
    location: row.location,
    country: row.country,
    remote: row.remote,
    employment_type: row.employment_type,
    url: row.url,
    description: row.description,
    salary: row.salary,
    tags: row.tags ?? [],
    created_at: row.created_at,
  };
}
