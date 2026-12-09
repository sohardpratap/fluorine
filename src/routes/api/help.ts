import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(2000) })).min(1).max(16),
});

export const Route = createFileRoute("/api/help")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
        const { streamResponse, GatewayError, PaymentRequiredError, RateLimitError } = await import("@lovable.dev/ai-gateway");
        const { helperInstructions } = await import("@/lib/helper-knowledge");

        let stream;
        try {
          stream = await streamResponse({
            model: "openai/gpt-6-astra",
            instructions: helperInstructions("Paperwise Chat"),
            input: parsed.data.messages.map((m) => ({ role: m.role, content: m.content })),
          });
        } catch (e) {
          if (e instanceof RateLimitError) return Response.json({ error: "The helper is busy. Try again in a moment." }, { status: 429 });
          if (e instanceof PaymentRequiredError) return Response.json({ error: "The helper is unavailable right now." }, { status: 402 });
          if (e instanceof GatewayError) console.error("help gateway error", e.code, e.ids);
          else console.error("help error", e);
          return Response.json({ error: "The helper couldn't answer. Try again." }, { status: 502 });
        }

        const enc = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            try {
              for await (const ev of stream) {
                if (ev.type === "response.output_text.delta") controller.enqueue(enc.encode(ev.delta));
              }
            } catch (e) {
              console.error("help stream error", e instanceof GatewayError ? e.code : e);
              controller.enqueue(enc.encode("\n\n_Sorry, the answer was interrupted. Please ask again._"));
            }
            controller.close();
          },
        });
        return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      },
    },
  },
});
