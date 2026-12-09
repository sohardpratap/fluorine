import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({
  conversationId: z.string().uuid().optional(),
  content: z.string().trim().min(1).max(8000).optional(),
  regenerate: z.boolean().optional(),
});

const json = (status: number, message: string, extra: Record<string, unknown> = {}) =>
  Response.json({ error: message, ...extra }, { status });

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getSessionId } = await import("@/lib/session.server");
        const { assertConversation, createConversation, loadApiKey } = await import("@/lib/store.server");
        const { openChatStream, readDeltas, describeError, buildSystemPrompt } = await import("@/lib/openai.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json(400, "Invalid request.");
        const { content, regenerate } = parsed.data;
        if (!content && !regenerate) return json(400, "Message is empty.");

        const sid = getSessionId();
        let creds;
        try { creds = await loadApiKey(sid); } catch { creds = null; }
        if (!creds) return json(412, "Add your API key in Settings to start chatting.", { code: "no_key" });

        let conversationId = parsed.data.conversationId;
        let conv = conversationId ? await assertConversation(sid, conversationId) : null;
        if (!conv) {
          if (regenerate) return json(404, "Conversation not found.");
          conversationId = await createConversation(sid);
          conv = { id: conversationId, title: "New chat" };
        }
        const cid = conversationId!;

        if (regenerate) {
          const { data: last } = await supabaseAdmin.from("messages").select("id,role")
            .eq("conversation_id", cid).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (last?.role === "assistant") await supabaseAdmin.from("messages").delete().eq("id", last.id);
        } else if (content) {
          await supabaseAdmin.from("messages").insert({ conversation_id: cid, role: "user", content });
          if (conv.title === "New chat") {
            const title = content.replace(/\s+/g, " ").slice(0, 60);
            await supabaseAdmin.from("conversations").update({ title }).eq("id", cid);
          }
        }

        const [{ data: docs }, { data: history }] = await Promise.all([
          supabaseAdmin.from("documents").select("name,content").eq("conversation_id", cid).order("created_at"),
          supabaseAdmin.from("messages").select("role,content").eq("conversation_id", cid)
            .order("created_at", { ascending: false }).limit(20),
        ]);
        const msgs = (history ?? []).reverse() as { role: "user" | "assistant"; content: string }[];
        if (!msgs.length || msgs[msgs.length - 1]?.role !== "user") return json(400, "Nothing to answer yet.");

        let upstream: Response;
        try {
          upstream = await openChatStream(creds.provider, creds.apiKey, creds.model, [
            { role: "system", content: buildSystemPrompt(docs ?? []) },
            ...msgs,
          ]);
        } catch {
          return json(503, "Couldn't reach the AI provider. Check your connection and try again.", { conversationId: cid });
        }
        if (!upstream.ok || !upstream.body) {
          const err = await describeError(upstream);
          return json(err.status, err.message, { conversationId: cid });
        }

        const body = upstream.body;
        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            let full = "";
            try {
              for await (const delta of readDeltas(body)) {
                full += delta;
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              const note = "\n\n_The response was interrupted. Try regenerating._";
              full += note;
              controller.enqueue(encoder.encode(note));
            }
            if (full.trim()) {
              await supabaseAdmin.from("messages").insert({ conversation_id: cid, role: "assistant", content: full });
            }
            await supabaseAdmin.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", cid);
            controller.close();
          },
        });
        return new Response(stream, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Conversation-Id": cid },
        });
      },
    },
  },
});
