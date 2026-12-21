import { json, requireUser } from "@/lib/api";
import { llmProviderById } from "@/lib/llm";

/**
 * Sends one tiny completion to the saved provider so a free key can be checked
 * before it is trusted with a draft. Reads the key from the database and never
 * returns it.
 */
export async function POST() {
  const { user, supabase, error } = await requireUser();
  if (error) return error;

  const { data: settings } = await supabase!
    .from("settings")
    .select("llm_provider, llm_api_key, llm_model")
    .eq("user_id", user!.id)
    .maybeSingle();

  const provider = llmProviderById(settings?.llm_provider);
  const apiKey = settings?.llm_api_key || (provider.envKey ? process.env[provider.envKey] : "");
  if (!apiKey) {
    return json({
      ok: false,
      status: 0,
      provider: provider.id,
      model: settings?.llm_model || provider.defaultModel,
      body: `No key saved for ${provider.label}. Paste one in Settings, or set ${provider.envKey}.`,
    });
  }

  const model = settings?.llm_model || provider.defaultModel;

  try {
    const res = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 16,
        messages: [{ role: "user", content: "Reply with the single word: ready" }],
      }),
    });
    const text = (await res.text()).replace(/\s+/g, " ").trim();
    let reply: string | null = null;
    if (res.ok) {
      try {
        reply = String(JSON.parse(text)?.choices?.[0]?.message?.content ?? "").slice(0, 80) || null;
      } catch {
        reply = null;
      }
    }
    return json({
      ok: res.ok,
      status: res.status,
      provider: provider.id,
      model,
      reply,
      body: res.ok ? "" : text.slice(0, 400),
    });
  } catch (e) {
    return json({
      ok: false,
      status: 0,
      provider: provider.id,
      model,
      body: (e as Error).message,
    });
  }
}
