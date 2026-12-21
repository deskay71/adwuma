import type { Settings } from "./types";

export type LlmProviderId = "openai" | "groq" | "gemini" | "openrouter";

export interface LlmProvider {
  id: LlmProviderId;
  label: string;
  /** All four speak the OpenAI chat-completions format. */
  baseUrl: string;
  /** Environment variable consulted when the user has not saved a key. */
  envKey: string;
  defaultModel: string;
  freeTier: boolean;
  note: string;
  signupUrl: string;
}

/**
 * Every provider here answers the OpenAI `/chat/completions` shape, so the
 * polish step is one client against a configurable base URL.
 *
 * OpenAI has no free API tier: a key is free to create but every call bills a
 * prepaid balance. The other three have a standing free tier and need no card.
 */
export const LLM_PROVIDERS: LlmProvider[] = [
  {
    id: "groq",
    label: "Groq (free)",
    baseUrl: "https://api.groq.com/openai/v1",
    envKey: "GROQ_API_KEY",
    defaultModel: "openai/gpt-oss-120b",
    freeTier: true,
    note: "No card. Roughly 1,000 requests a day on the free plan.",
    signupUrl: "https://console.groq.com/keys",
  },
  {
    id: "gemini",
    label: "Google Gemini (free)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    envKey: "GEMINI_API_KEY",
    defaultModel: "gemini-3.5-flash",
    freeTier: true,
    note: "No card. Free tier on the Flash models; limits shown in AI Studio.",
    signupUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "openrouter",
    label: "OpenRouter (free models)",
    baseUrl: "https://openrouter.ai/api/v1",
    envKey: "OPENROUTER_API_KEY",
    defaultModel: "google/gemma-4-31b-it:free",
    freeTier: true,
    note: "No card. Model IDs ending in :free. About 50 free requests a day.",
    signupUrl: "https://openrouter.ai/keys",
  },
  {
    id: "openai",
    label: "OpenAI (paid)",
    baseUrl: "https://api.openai.com/v1",
    envKey: "OPENAI_API_KEY",
    defaultModel: "gpt-4o-mini",
    freeTier: false,
    note: "No free tier. Needs a prepaid balance.",
    signupUrl: "https://platform.openai.com/api-keys",
  },
];

export function llmProviderById(id: string | null | undefined): LlmProvider {
  return LLM_PROVIDERS.find((provider) => provider.id === id) ?? LLM_PROVIDERS[0];
}

export interface LlmTarget {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Resolve the provider and key to call, or null when nothing is configured.
 * A key saved in Settings wins; otherwise fall back to the provider's
 * environment variable so a single deployment-wide key still works.
 */
export function llmTargetFromSettings(settings: Settings | null): LlmTarget | null {
  if (!settings) return null;
  const provider = llmProviderById(settings.llm_provider);
  const apiKey = settings.llm_api_key || (provider.envKey ? process.env[provider.envKey] : "");
  if (!apiKey) return null;
  return {
    name: provider.label,
    baseUrl: provider.baseUrl,
    apiKey,
    model: settings.llm_model || provider.defaultModel,
  };
}
