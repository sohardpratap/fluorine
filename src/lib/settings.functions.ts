import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ApiConfigInfo } from "./types";
import { PROVIDER_IDS } from "./providers";

const modelSchema = z.string().min(1).max(160).regex(/^[a-zA-Z0-9.\-_:/@]+$/);

export const getApiConfig = createServerFn({ method: "GET" }).handler(async (): Promise<ApiConfigInfo> => {
  const { getSessionId } = await import("./session.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sid = getSessionId();
  const { data } = await supabaseAdmin
    .from("api_configs").select("provider,model,key_hint,last_tested_at,last_test_ok").eq("session_id", sid).maybeSingle();
  if (!data) return { configured: false, provider: "openai", model: "gpt-4o-mini", keyHint: null, lastTestedAt: null, lastTestOk: null };
  return { configured: true, provider: data.provider, model: data.model, keyHint: data.key_hint, lastTestedAt: data.last_tested_at, lastTestOk: data.last_test_ok };
});

export const saveApiConfig = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ provider: z.enum(PROVIDER_IDS), model: modelSchema, apiKey: z.string().trim().max(300).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { encrypt } = await import("./crypto.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sid = getSessionId();
    if (data.apiKey) {
      if (!/^\S{10,}$/.test(data.apiKey))
        return { ok: false as const, error: "That doesn't look like a valid API key." };
      const enc = await encrypt(data.apiKey);
      const { error } = await supabaseAdmin.from("api_configs").upsert({
        session_id: sid, provider: data.provider, model: data.model,
        encrypted_key: enc.ciphertext, key_iv: enc.iv, key_hint: `…${data.apiKey.slice(-4)}`,
        last_tested_at: null, last_test_ok: null, updated_at: new Date().toISOString(),
      });
      if (error) return { ok: false as const, error: "Couldn't save your settings." };
      return { ok: true as const };
    }
    const { data: rows, error } = await supabaseAdmin
      .from("api_configs").update({ model: data.model, provider: data.provider, updated_at: new Date().toISOString() })
      .eq("session_id", sid).select("session_id");
    if (error) return { ok: false as const, error: "Couldn't save your settings." };
    if (!rows?.length) return { ok: false as const, error: "Enter an API key first." };
    return { ok: true as const };
  });

export const testApiConnection = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ provider: z.enum(PROVIDER_IDS), apiKey: z.string().trim().max(300).optional(), model: modelSchema }).parse(d))
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { loadApiKey } = await import("./store.server");
    const { testKey } = await import("./openai.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sid = getSessionId();
    const stored = data.apiKey ? null : await loadApiKey(sid);
    const key = data.apiKey || (stored?.provider === data.provider ? stored.apiKey : undefined);
    if (!key) return { ok: false as const, message: "Enter an API key to test." };
    const result = await testKey(data.provider, key, data.model);
    if (!data.apiKey) {
      await supabaseAdmin.from("api_configs")
        .update({ last_tested_at: new Date().toISOString(), last_test_ok: result.ok }).eq("session_id", sid);
    }
    return result.ok ? { ok: true as const, message: `Connected. ${data.model} responded.` } : { ok: false as const, message: result.message };
  });

export const clearApiConfig = createServerFn({ method: "POST" }).handler(async () => {
  const { getSessionId } = await import("./session.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("api_configs").delete().eq("session_id", getSessionId());
  return { ok: true };
});

export const listProviderModels = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ provider: z.enum(PROVIDER_IDS), apiKey: z.string().trim().max(300).optional() }).parse(d))
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { loadApiKey } = await import("./store.server");
    const { listModels } = await import("./openai.server");
    const stored = data.apiKey ? null : await loadApiKey(getSessionId()).catch(() => null);
    const key = data.apiKey || (stored?.provider === data.provider ? stored.apiKey : null);
    return listModels(data.provider, key);
  });
