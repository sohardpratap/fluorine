// OpenAI integration using the user's own key. Never log the key.
import { getProvider, isFreeModel, type ModelOption } from "./providers";

function headers(provider: string, apiKey: string): Record<string, string> {
  const h: Record<string, string> = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  if (provider === "anthropic") { h["x-api-key"] = apiKey; h["anthropic-version"] = "2023-06-01"; }
  return h;
}

export async function listModels(provider: string, apiKey: string | null): Promise<{ models: ModelOption[]; error?: string }> {
  const p = getProvider(provider);
  if (!apiKey && provider !== "openrouter") return { models: [] };
  try {
    const res = await fetch(`${p.baseUrl}/models`, apiKey ? { headers: headers(provider, apiKey) } : {});
    if (!res.ok) return { models: [], error: (await describeError(res)).message };
    const body = (await res.json()) as unknown;
    const list = (Array.isArray(body) ? body : ((body as { data?: unknown[]; models?: unknown[] }).data ?? (body as { models?: unknown[] }).models ?? [])) as {
      id?: string; name?: string; display_name?: string; type?: string; pricing?: Record<string, unknown>;
    }[];
    const models = list
      .filter((m) => typeof m.id === "string" && (!m.type || m.type === "chat" || m.type === "model"))
      .map((m) => {
        const id = m.id!.replace(/^models\//, "");
        return { id, name: m.name ?? m.display_name ?? id, free: isFreeModel(id, m.pricing) };
      })
      .filter((m) => !/(embed|whisper|tts|dall-e|moderation|image|audio|transcribe|realtime|search|lyria|veo|imagen|music)/i.test(m.id))
      .sort((a, b) => Number(b.free) - Number(a.free) || a.name.localeCompare(b.name));
    return { models };
  } catch {
    return { models: [], error: "Couldn't reach the provider to list models." };
  }
}

export type ProviderError = { status: number; message: string };

export async function describeError(res: Response): Promise<ProviderError> {
  let code = "";
  try {
    const body = (await res.json()) as { error?: { code?: string; type?: string } };
    code = body.error?.code ?? body.error?.type ?? "";
  } catch { /* ignore */ }
  if (res.status === 401) return { status: 401, message: "Your API key was rejected. Check it in Settings." };
  if (res.status === 429 && code === "insufficient_quota")
    return { status: 402, message: "Your provider account has no remaining credits. Add billing with the provider and try again." };
  if (res.status === 429) return { status: 429, message: "The provider is rate-limiting this key. Wait a moment and try again." };
  if (res.status === 404 || code === "model_not_found")
    return { status: 404, message: "This key doesn't have access to the selected model. Pick another in Settings." };
  if (res.status === 403) return { status: 403, message: "This key isn't allowed to use that model or region." };
  return { status: 502, message: "The AI provider returned an error. Try again shortly." };
}

export async function testKey(provider: string, apiKey: string, model: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(`${getProvider(provider).baseUrl}/chat/completions`, {
      method: "POST",
      headers: headers(provider, apiKey),
      body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 1 }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, message: (await describeError(res)).message };
  } catch {
    return { ok: false, message: "Couldn't reach the AI provider. Check your connection and try again." };
  }
}

export type LlmMessage = { role: "system" | "user" | "assistant"; content: string };

export async function openChatStream(provider: string, apiKey: string, model: string, messages: LlmMessage[]) {
  return fetch(`${getProvider(provider).baseUrl}/chat/completions`, {
    method: "POST",
    headers: headers(provider, apiKey),
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.2 }),
  });
}

/** Yields text deltas from an OpenAI SSE body. */
export async function* readDeltas(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
        const t = json.choices?.[0]?.delta?.content;
        if (t) yield t;
      } catch { /* partial line */ }
    }
  }
}

export function buildSystemPrompt(docs: { name: string; content: string }[]) {
  const header = `You are Fluorine, an assistant that answers questions about the user's documents.
Rules:
- Answer using the documents below as your primary and authoritative source.
- If the answer is not in the documents, say clearly that the documents don't contain it. You may then offer general knowledge, but label it explicitly as not from the documents.
- Never invent quotes, figures or facts about the documents.
- When helpful, reference the document name. Use concise Markdown.`;
  if (docs.length === 0)
    return `${header}\n\nNo documents are attached yet. Tell the user to upload a PDF, DOCX or TXT file for document-grounded answers; you may still answer general questions, labelled as general knowledge.`;
  const body = docs.map((d) => `<document name="${d.name}">\n${d.content}\n</document>`).join("\n\n");
  return `${header}\n\nDOCUMENTS:\n${body}`;
}
