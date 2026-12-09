// Client-safe provider registry. All providers speak the OpenAI-compatible chat API.
export const PROVIDERS = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1", free: null, keyPlaceholder: "sk-...",
    defaultModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "gpt-4.1-nano"] },
  { id: "openrouter", label: "OpenRouter (300+ models)", baseUrl: "https://openrouter.ai/api/v1", free: "Has free models", keyPlaceholder: "sk-or-...",
    defaultModels: ["openai/gpt-4o-mini", "anthropic/claude-3.5-sonnet", "meta-llama/llama-3.3-70b-instruct:free"] },
  { id: "anthropic", label: "Anthropic (Claude)", baseUrl: "https://api.anthropic.com/v1", free: null, keyPlaceholder: "sk-ant-...",
    defaultModels: ["claude-3-5-haiku-latest", "claude-3-7-sonnet-latest", "claude-sonnet-4-0"] },
  { id: "gemini", label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", free: "Free tier", keyPlaceholder: "AIza...",
    defaultModels: ["gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-pro"] },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", free: "Free tier", keyPlaceholder: "gsk_...",
    defaultModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"] },
  { id: "mistral", label: "Mistral", baseUrl: "https://api.mistral.ai/v1", free: "Free tier", keyPlaceholder: "Your Mistral key",
    defaultModels: ["mistral-small-latest", "mistral-large-latest"] },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", free: null, keyPlaceholder: "sk-...",
    defaultModels: ["deepseek-chat", "deepseek-reasoner"] },
  { id: "xai", label: "xAI (Grok)", baseUrl: "https://api.x.ai/v1", free: null, keyPlaceholder: "xai-...",
    defaultModels: ["grok-3-mini", "grok-3"] },
  { id: "together", label: "Together AI", baseUrl: "https://api.together.xyz/v1", free: "Has free models", keyPlaceholder: "Your Together key",
    defaultModels: ["meta-llama/Llama-3.3-70B-Instruct-Turbo-Free"] },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];
export const PROVIDER_IDS = PROVIDERS.map((p) => p.id) as [ProviderId, ...ProviderId[]];
export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
export type ModelOption = { id: string; name: string; free: boolean };

/** A model is free when the provider's own price list says input and output cost 0, or its id is tagged free. */
export function isFreeModel(id: string, pricing?: { prompt?: unknown; completion?: unknown; input?: unknown; output?: unknown }) {
  if (/(:free$|-free$)/i.test(id)) return true;
  if (!pricing) return false;
  const a = Number(pricing.prompt ?? pricing.input);
  const b = Number(pricing.completion ?? pricing.output);
  return a === 0 && b === 0;
}
