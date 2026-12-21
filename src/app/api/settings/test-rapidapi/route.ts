import { json, fail, requireUser } from "@/lib/api";

/**
 * Probes the saved RapidAPI key against JSearch and returns the provider's own
 * response, so "JSearch responded 403" can be diagnosed instead of guessed at.
 *
 * The key is read from the database on the server. It is never accepted from
 * the browser and never returned in the response body.
 */
export async function POST() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const { data: settings } = await supabase!
    .from("settings")
    .select("rapidapi_key")
    .eq("user_id", user!.id)
    .maybeSingle();

  const key = settings?.rapidapi_key;
  if (!key) return fail("Save a RapidAPI key first, then test it.");

  const endpoint = "https://jsearch.p.rapidapi.com/search-v2";
  const params = new URLSearchParams({
    query: "software engineer",
    num_pages: "1",
    country: "us",
    date_posted: "all",
  });

  try {
    const res = await fetch(`${endpoint}?${params.toString()}`, {
      headers: {
        "X-RapidAPI-Key": key,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
      },
    });
    const text = (await res.text()).replace(/\s+/g, " ").trim();

    let jobs: number | null = null;
    if (res.ok) {
      try {
        const parsed = JSON.parse(text);
        jobs = Array.isArray(parsed?.data) ? parsed.data.length : null;
      } catch {
        jobs = null;
      }
    }

    return json({ ok: res.ok, status: res.status, endpoint, jobs, body: text.slice(0, 400) });
  } catch (e) {
    return json({ ok: false, status: 0, endpoint, jobs: null, body: (e as Error).message });
  }
}
