import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_FILE_BYTES, MAX_WORDS, checkWordBudget, countWords, fileTypeOf } from "./limits";

type UploadResult =
  | { ok: true; conversationId: string; document: { id: string; name: string; file_type: string; word_count: number } }
  | { ok: false; error: string; conversationId?: string };

export const uploadDocument = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected form data");
    const file = d.get("file");
    const conv = d.get("conversationId");
    return z.object({
      file: z.instanceof(File),
      conversationId: z.string().uuid().optional(),
    }).parse({ file, conversationId: typeof conv === "string" && conv ? conv : undefined });
  })
  .handler(async ({ data }): Promise<UploadResult> => {
    const { getSessionId } = await import("./session.server");
    const { assertConversation, createConversation } = await import("./store.server");
    const { extractText } = await import("./extract.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sid = getSessionId();
    const { file } = data;
    const type = fileTypeOf(file.name);
    if (!type) return { ok: false, error: "Unsupported file type. Upload a PDF, DOCX or TXT file." };
    if (file.size > MAX_FILE_BYTES) return { ok: false, error: "File is larger than 5 MB." };

    let text: string;
    try {
      text = await extractText(type, new Uint8Array(await file.arrayBuffer()));
    } catch (e) {
      console.error("extract failed", e);
      return { ok: false, error: "We couldn't read this file. It may be corrupted or password-protected." };
    }
    const words = countWords(text);
    if (words === 0) return { ok: false, error: "No readable text found. Scanned PDFs (images) aren't supported." };

    let conversationId = data.conversationId;
    if (conversationId && !(await assertConversation(sid, conversationId))) conversationId = undefined;

    let existing = 0;
    if (conversationId) {
      const { data: docs } = await supabaseAdmin.from("documents").select("word_count").eq("conversation_id", conversationId);
      existing = (docs ?? []).reduce((s, d) => s + d.word_count, 0);
    }
    const budget = checkWordBudget(existing, words);
    if (!budget.ok) {
      return {
        ok: false,
        error: existing
          ? `“${file.name}” has ${words.toLocaleString()} words, but only ${budget.remaining.toLocaleString()} of the ${MAX_WORDS.toLocaleString()}-word limit remain in this chat. Remove a document first.`
          : `“${file.name}” has ${words.toLocaleString()} words. The limit is ${MAX_WORDS.toLocaleString()} words.`,
      };
    }
    if (!conversationId) conversationId = await createConversation(sid);

    const { data: doc, error } = await supabaseAdmin.from("documents")
      .insert({ conversation_id: conversationId, session_id: sid, name: file.name.slice(0, 200), file_type: type, word_count: words, content: text })
      .select("id,name,file_type,word_count").single();
    if (error) return { ok: false, error: "Couldn't save the document.", conversationId };
    await supabaseAdmin.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return { ok: true, conversationId, document: doc };
  });

export const removeDocument = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { getSessionId } = await import("./session.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("documents").delete().eq("id", data.id).eq("session_id", getSessionId());
    return { ok: true };
  });
