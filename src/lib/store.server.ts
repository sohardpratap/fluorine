import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decrypt } from "./crypto.server";

// All data access is scoped by the anonymous session id; tables have RLS with no public policies.
export async function assertConversation(sessionId: string, conversationId: string) {
  const { data, error } = await supabaseAdmin
    .from("conversations").select("id,title").eq("id", conversationId).eq("session_id", sessionId).maybeSingle();
  if (error) throw new Error("Couldn't load the conversation.");
  return data;
}

export async function createConversation(sessionId: string) {
  const { data, error } = await supabaseAdmin.from("conversations").insert({ session_id: sessionId }).select("id").single();
  if (error) throw new Error("Couldn't start a new conversation.");
  return data.id;
}

export async function loadApiKey(sessionId: string) {
  const { data } = await supabaseAdmin.from("api_configs").select("*").eq("session_id", sessionId).maybeSingle();
  if (!data) return null;
  return { model: data.model, provider: data.provider, apiKey: await decrypt(data.encrypted_key, data.key_iv) };
}
