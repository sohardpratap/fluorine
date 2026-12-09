import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ChatMessage, ConversationSummary, DocumentInfo } from "./types";

const idSchema = z.object({ id: z.string().uuid() });

export const listConversations = createServerFn({ method: "GET" }).handler(async (): Promise<ConversationSummary[]> => {
  const { getSessionId } = await import("./session.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("conversations").select("id,title,updated_at").eq("session_id", getSessionId())
    .order("updated_at", { ascending: false }).limit(50);
  return data ?? [];
});

export const getConversation = createServerFn({ method: "GET" })
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data }): Promise<{ found: boolean; title: string; messages: ChatMessage[]; documents: DocumentInfo[] }> => {
    const { getSessionId } = await import("./session.server");
    const { assertConversation } = await import("./store.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const conv = await assertConversation(getSessionId(), data.id);
    if (!conv) return { found: false, title: "", messages: [], documents: [] };
    const [m, d] = await Promise.all([
      supabaseAdmin.from("messages").select("id,role,content,created_at").eq("conversation_id", data.id).order("created_at"),
      supabaseAdmin.from("documents").select("id,name,file_type,word_count,created_at").eq("conversation_id", data.id).order("created_at"),
    ]);
    return { found: true, title: conv.title, messages: (m.data ?? []) as ChatMessage[], documents: d.data ?? [] };
  });

export const deleteConversation = createServerFn({ method: "POST" })
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("conversations").delete().eq("id", data.id).eq("session_id", getSessionId());
    return { ok: true };
  });

export const clearConversation = createServerFn({ method: "POST" })
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { assertConversation } = await import("./store.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!(await assertConversation(getSessionId(), data.id))) return { ok: false };
    await supabaseAdmin.from("messages").delete().eq("conversation_id", data.id);
    await supabaseAdmin.from("conversations").update({ title: "New chat", updated_at: new Date().toISOString() }).eq("id", data.id);
    return { ok: true };
  });
