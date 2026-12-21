-- Replace the single OpenAI key with a configurable chat-completions provider.
-- Groq, Gemini and OpenRouter all have standing free tiers and speak the same
-- /chat/completions shape, so the polish step can run without a paid OpenAI key.
alter table public.settings
  add column llm_provider text not null default 'groq',
  add column llm_api_key text,
  add column llm_model text;

-- Carry over a key the user had already saved, so nothing has to be re-entered.
update public.settings
  set llm_api_key = openai_key
  where openai_key is not null;

alter table public.settings drop column openai_key;

alter table public.settings
  add constraint settings_llm_provider_check
  check (llm_provider in ('openai', 'groq', 'gemini', 'openrouter'));
