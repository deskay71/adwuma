import { json, fail, requireUser, parseJson } from "@/lib/api";
import type { SendMethod } from "@/lib/types";

const LLM_PROVIDERS = ["openai", "groq", "gemini", "openrouter"] as const;

/** Secrets are masked on the way out, never sent back in the clear. */
function maskSecrets(row: Record<string, any>): Record<string, any> {
  const safe: Record<string, any> = { ...row };
  for (const key of ["gmail_app_password", "rapidapi_key", "llm_api_key", "openai_key"]) {
    if (safe[key]) safe[key] = "••••••••••••";
  }
  return safe;
}

export async function GET() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { data: settings } = await supabase!
    .from("settings")
    .select("*")
    .eq("user_id", user!.id)
    .maybeSingle();
  return json({ settings: settings ? maskSecrets(settings) : null });
}

export async function PUT(req: Request) {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const body = await parseJson<{
    send_method?: SendMethod;
    gmail_address?: string;
    gmail_app_password?: string;
    daily_cap?: number;
    auto_apply?: boolean;
    rapidapi_key?: string;
    openai_key?: string;
    llm_provider?: (typeof LLM_PROVIDERS)[number];
    llm_api_key?: string;
    llm_model?: string;
    tone?: "warm" | "direct" | "bold";
  }>(req);
  if (!body) return fail("Invalid request body");

  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (body.send_method) {
    if (!["gmail-compose", "smtp"].includes(body.send_method)) return fail("Unknown send method");
    payload.send_method = body.send_method;
  }
  if ("gmail_address" in body) {
    payload.gmail_address = body.gmail_address?.trim().toLowerCase() || null;
  }
  if ("gmail_app_password" in body) {
    // Empty string clears the stored password.
    payload.gmail_app_password = body.gmail_app_password?.trim() || null;
  }
  if ("daily_cap" in body) {
    payload.daily_cap = Math.max(1, Math.min(50, Number(body.daily_cap) || 10));
  }
  if ("auto_apply" in body) payload.auto_apply = Boolean(body.auto_apply);
  if ("rapidapi_key" in body) payload.rapidapi_key = body.rapidapi_key?.trim() || null;
  // Accepted so an older client still saves; stored under the new column.
  if ("openai_key" in body) payload.llm_api_key = body.openai_key?.trim() || null;
  if (body.llm_provider) {
    if (!LLM_PROVIDERS.includes(body.llm_provider)) return fail("Unknown AI provider");
    payload.llm_provider = body.llm_provider;
  }
  if ("llm_api_key" in body) payload.llm_api_key = body.llm_api_key?.trim() || null;
  if ("llm_model" in body) payload.llm_model = body.llm_model?.trim() || null;
  if (body.tone && ["warm", "direct", "bold"].includes(body.tone)) payload.tone = body.tone;

  const { data, error: dbError } = await supabase!
    .from("settings")
    .upsert({ user_id: user!.id, ...payload }, { onConflict: "user_id" })
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);

  return json({ settings: maskSecrets(data) });
}
