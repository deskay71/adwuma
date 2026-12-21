import { json, fail, requireUser, parseJson } from "@/lib/api";
import type { SendMethod } from "@/lib/types";

export async function GET() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;
  const { data: settings } = await supabase!
    .from("settings")
    .select("*")
    .eq("user_id", user!.id)
    .maybeSingle();

  // Never send secrets to the browser, here or on the way out of a save.
  const safe = { ...(settings ?? {}) } as Record<string, unknown>;
  if (safe.gmail_app_password) safe.gmail_app_password = "••••••••••••";
  if (safe.rapidapi_key) safe.rapidapi_key = "••••••••••••";
  if (safe.openai_key) safe.openai_key = "••••••••••••";

  return json({ settings: safe });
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
  if ("openai_key" in body) payload.openai_key = body.openai_key?.trim() || null;
  if (body.tone && ["warm", "direct", "bold"].includes(body.tone)) payload.tone = body.tone;

  const { data, error: dbError } = await supabase!
    .from("settings")
    .upsert({ user_id: user!.id, ...payload }, { onConflict: "user_id" })
    .select("*")
    .single();

  if (dbError) return fail(dbError.message, 500);

  // Never send the secret back to the browser.
  const safe = { ...data } as Record<string, unknown>;
  if (safe.gmail_app_password) safe.gmail_app_password = "••••••••••••";
  if (safe.rapidapi_key) safe.rapidapi_key = "••••••••••••";
  if (safe.openai_key) safe.openai_key = "••••••••••••";

  return json({ settings: safe });
}
