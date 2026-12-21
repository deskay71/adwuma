import { fail, requireUser, json } from "@/lib/api";
import { analyzeCv, extractTextFromFile, suggestKeywords } from "@/lib/cv";

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = ["pdf", "docx", "txt", "md"];

export async function POST(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Attach a CV file (PDF, DOCX, TXT or MD).");

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!ALLOWED.includes(ext)) return fail("Only PDF, DOCX, TXT or MD files are supported.");
  if (file.size > MAX_BYTES) return fail("File is too large (max 8 MB).");

  let text: string;
  try {
    text = await extractTextFromFile(file);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Could not read that file.");
  }

  if (text.trim().length < 40) {
    return fail("We could not pull enough text from that file. Try a PDF or paste your CV text instead.");
  }

  const analysis = analyzeCv(text);
  const storagePath = `${user!.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const { error: uploadError } = await supabase!.storage
    .from("cvs")
    .upload(storagePath, file, { upsert: true, contentType: file.type || "application/octet-stream" });

  if (uploadError) {
    return fail(`Could not store the file: ${uploadError.message}`, 500);
  }

  const updates: Record<string, unknown> = {
    cv_text: text,
    cv_file_path: storagePath,
    cv_file_name: file.name,
    updated_at: new Date().toISOString(),
  };
  if (analysis.name) updates.full_name = analysis.name;
  if (analysis.headline) updates.headline = analysis.headline;
  if (analysis.yearsExperience > 0) updates.years_experience = analysis.yearsExperience;

  const { data: profile, error: dbError } = await supabase!
    .from("profiles")
    .update(updates)
    .eq("id", user!.id)
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);

  return json({
    profile,
    analysis: {
      name: analysis.name,
      headline: analysis.headline,
      skills: analysis.skills,
      yearsExperience: analysis.yearsExperience,
      achievements: analysis.achievements,
      education: analysis.education,
      wordCount: analysis.wordCount,
      suggestedKeywords: suggestKeywords(analysis),
    },
  });
}

/** Save CV text pasted directly by the user. */
export async function PUT(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const body = (await req.json().catch(() => null)) as { text?: string } | null;
  const text = body?.text?.trim();
  if (!text || text.length < 40) return fail("Paste your CV text (at least a few lines).");

  const analysis = analyzeCv(text);
  const { data: profile, error: dbError } = await supabase!
    .from("profiles")
    .update({
      cv_text: text,
      cv_file_path: null,
      cv_file_name: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user!.id)
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);
  return json({ profile, analysis });
}

export async function DELETE() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const { data: profile } = await supabase!
    .from("profiles")
    .select("cv_file_path")
    .eq("id", user!.id)
    .single();

  if (profile?.cv_file_path) {
    await supabase!.storage.from("cvs").remove([profile.cv_file_path]);
  }

  const { data, error: dbError } = await supabase!
    .from("profiles")
    .update({
      cv_text: null,
      cv_file_path: null,
      cv_file_name: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user!.id)
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);
  return json({ profile: data });
}
