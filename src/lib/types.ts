export type ConversationSummary = { id: string; title: string; updated_at: string };
export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
export type DocumentInfo = { id: string; name: string; file_type: string; word_count: number; created_at: string };
export type ApiConfigInfo = {
  configured: boolean;
  provider: string;
  model: string;
  keyHint: string | null;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
};
export const OPENAI_MODELS = [
  { id: "gpt-4o-mini", label: "GPT-4o mini", note: "Fast and inexpensive" },
  { id: "gpt-4o", label: "GPT-4o", note: "Strong general model" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini", note: "Long-context, balanced" },
  { id: "gpt-4.1", label: "GPT-4.1", note: "Most capable 4.1 model" },
  { id: "gpt-4.1-nano", label: "GPT-4.1 nano", note: "Lowest latency" },
] as const;
