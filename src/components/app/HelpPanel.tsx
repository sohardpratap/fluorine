import { useEffect, useRef, useState } from "react";
import { ArrowUp, CircleHelp, Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Markdown } from "./Markdown";

type Msg = { role: "user" | "assistant"; content: string };
const SUGGESTIONS = ["How do I select a model?", "Which models are free?", "What files can I upload?", "Is my API key safe?"];

export function HelpPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    const history: Msg[] = [...msgs, { role: "user", content: question }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setInput(""); setBusy(true); setError(null);
    try {
      const res = await fetch("/api/help", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.filter((m) => m.content).slice(-12) }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "The helper couldn't answer. Try again.");
      }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        setMsgs([...history, { role: "assistant", content: text }]);
      }
    } catch (e) {
      setMsgs(history);
      setError(e instanceof Error ? e.message : "Connection lost.");
    } finally { setBusy(false); }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <div className="border-b border-border px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-base"><CircleHelp className="size-4 text-primary" /> Paperwise Chat help</SheetTitle>
          <SheetDescription className="mt-0.5 text-xs">Ask how documents, models and settings work.</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {msgs.length === 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Try one of these:</p>
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => void ask(s)} className="block w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-left text-sm hover:border-ring">{s}</button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-3.5 py-2 text-sm whitespace-pre-wrap" data-testid="help-user">{m.content}</div>
          ) : (
            <div key={i} className="text-sm" data-testid="help-answer">
              {m.content ? <Markdown>{m.content}</Markdown> : <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Helper is typing" />}
            </div>
          ))}
          {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(input); }} className="flex items-center gap-2 border-t border-border p-3">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about Paperwise Chat…" aria-label="Ask the helper"
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm outline-hidden focus:border-ring" />
          <button type="submit" disabled={!input.trim() || busy} aria-label="Send question" className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-30">
            <ArrowUp className="size-4" />
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
