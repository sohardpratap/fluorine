import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { CircleHelp, AlertCircle, ArrowUp, Eraser, FileText, Loader2, Paperclip, Square, Upload, X } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { MessageItem } from "@/components/app/MessageItem";
import { HelpPanel } from "@/components/app/HelpPanel";
import { apiConfigQuery, conversationQuery } from "@/lib/queries";
import { uploadDocument, removeDocument } from "@/lib/documents.functions";
import { clearConversation } from "@/lib/chat.functions";
import { MAX_WORDS, fileTypeOf, MAX_FILE_BYTES } from "@/lib/limits";
import { usePrefs } from "@/lib/preferences";
import type { ChatMessage } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ c: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Fluorine — Chat with your documents" },
      { name: "description", content: "Upload a PDF, DOCX or TXT file and ask questions grounded in its contents." },
      { property: "og:title", content: "Fluorine — Chat with your documents" },
      { property: "og:description", content: "Upload a PDF, DOCX or TXT file and ask questions grounded in its contents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatPage,
});

type Pending = { user?: ChatMessage; assistant: string } | null;

function ChatPage() {
  const { c } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [prefs] = usePrefs();
  const conv = useQuery({ ...conversationQuery(c ?? ""), enabled: !!c });
  const config = useQuery(apiConfigQuery());
  const upload = useServerFn(uploadDocument);
  const rmDoc = useServerFn(removeDocument);
  const clear = useServerFn(clearConversation);

  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const messages = conv.data?.messages ?? [];
  const docs = conv.data?.documents ?? [];
  const used = docs.reduce((s, d) => s + d.word_count, 0);
  const busy = pending !== null;

  useEffect(() => { setError(null); setPending(null); }, [c]);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, pending?.assistant, c]);

  const refresh = async (id: string) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["conversation", id] }),
      qc.invalidateQueries({ queryKey: ["conversations"] }),
    ]);
  };

  async function handleFiles(files: FileList | File[]) {
    const file = Array.from(files)[0];
    if (!file) return;
    if (!fileTypeOf(file.name)) { toast.error("Unsupported file type. Upload a PDF, DOCX or TXT file."); return; }
    if (file.size > MAX_FILE_BYTES) { toast.error("File is larger than 5 MB."); return; }
    setUploading(file.name);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (c) fd.append("conversationId", c);
      const res = await upload({ data: fd });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${res.document.name} added · ${res.document.word_count} words`);
      await refresh(res.conversationId);
      if (res.conversationId !== c) navigate({ search: { c: res.conversationId }, replace: true });
    } catch {
      toast.error("Upload failed. Check your connection and try again.");
    } finally {
      setUploading(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const rmMut = useMutation({
    mutationFn: (id: string) => rmDoc({ data: { id } }),
    onSuccess: () => c && refresh(c),
  });
  const clearMut = useMutation({
    mutationFn: (id: string) => clear({ data: { id } }),
    onSuccess: () => { if (c) refresh(c); toast.success("Conversation cleared"); },
  });

  async function stream(body: { content?: string; regenerate?: boolean }, optimistic?: ChatMessage) {
    setError(null);
    setPending({ ...(optimistic ? { user: optimistic } : {}), assistant: "" });
    const ac = new AbortController();
    abortRef.current = ac;
    let targetId = c;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(c ? { conversationId: c } : {}), ...body }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => ({}))) as { error?: string; code?: string; conversationId?: string };
        targetId = j.conversationId ?? targetId;
        setError({ message: j.error ?? "Something went wrong.", ...(j.code ? { code: j.code } : {}) });
        if (optimistic && !targetId) setInput(optimistic.content);
      } else {
        targetId = res.headers.get("X-Conversation-Id") ?? targetId;
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let text = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          text += dec.decode(value, { stream: true });
          setPending((p) => (p ? { ...p, assistant: text } : p));
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError({ message: "Connection lost. Check your network and try again." });
    } finally {
      abortRef.current = null;
      if (targetId) {
        await refresh(targetId);
        if (targetId !== c) navigate({ search: { c: targetId }, replace: true });
      }
      setPending(null);
    }
  }

  function send() {
    const content = input.trim();
    if (!content || busy) return;
    setInput("");
    void stream({ content }, { id: "pending", role: "user", content, created_at: new Date().toISOString() });
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
  };

  const lastAssistantIdx = messages.map((m) => m.role).lastIndexOf("assistant");
  const showEmpty = messages.length === 0 && !pending;
  const notConfigured = config.data && !config.data.configured;

  return (
    <AppShell
      {...(c ? { activeId: c } : {})}
      header={
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{c ? conv.data?.title ?? "…" : "New chat"}</h1>
          {docs.length > 0 && (
            <span className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground sm:inline-flex">
              <FileText className="size-3" /> {docs.length} {docs.length === 1 ? "document" : "documents"}
            </span>
          )}
          <button
            onClick={() => setHelpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <CircleHelp className="size-3.5" /> Help
          </button>
          {c && messages.length > 0 && (
            <button
              onClick={() => clearMut.mutate(c)}
              disabled={busy || clearMut.isPending}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              <Eraser className="size-3.5" /> Clear
            </button>
          )}
        </div>
      }
    >
      <div
        className="relative flex min-h-0 flex-1 flex-col"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
        onDrop={onDrop}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-primary bg-background/90">
            <p className="text-sm font-medium text-primary">Drop to add to this chat</p>
          </div>
        )}

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
            {notConfigured && (
              <div className="mb-5 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
                <p className="flex-1">
                  Add your API key to start asking questions.{" "}
                  <Link to="/settings" className="font-medium underline underline-offset-2">Open settings</Link>
                </p>
              </div>
            )}

            {c && conv.isPending ? (
              <div className="space-y-4">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />)}</div>
            ) : c && conv.data && !conv.data.found ? (
              <div className="py-20 text-center">
                <p className="font-medium">This conversation doesn't exist.</p>
                <Link to="/" search={{}} className="mt-2 inline-block text-sm text-primary underline underline-offset-2">Start a new chat</Link>
              </div>
            ) : showEmpty ? (
              <EmptyState
                hasDocs={docs.length > 0}
                uploading={uploading}
                onPick={() => fileRef.current?.click()}
                onSuggest={(q) => { setInput(q); textRef.current?.focus(); }}
                onHelp={() => setHelpOpen(true)}
              />
            ) : (
              <div className="space-y-7">
                {messages.map((m, i) => (
                  <MessageItem
                    key={m.id}
                    role={m.role}
                    content={m.content}
                    createdAt={m.created_at}
                    showTimestamp={prefs.showTimestamps}
                    {...(i === lastAssistantIdx && i === messages.length - 1 && !busy
                      ? { onRegenerate: () => void stream({ regenerate: true }) }
                      : {})}
                  />
                ))}
                {pending?.user && <MessageItem role="user" content={pending.user.content} createdAt={pending.user.created_at} showTimestamp={prefs.showTimestamps} />}
                {pending && !error && <MessageItem role="assistant" content={pending.assistant} streaming showTimestamp={false} />}
              </div>
            )}

            {error && (
              <div role="alert" className="mt-6 flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="flex-1">
                  <p>{error.message}</p>
                  {error.code === "no_key" || /key|model|Settings/.test(error.message) ? (
                    <Link to="/settings" className="mt-1 inline-block font-medium underline underline-offset-2">Go to settings</Link>
                  ) : c && messages[messages.length - 1]?.role === "user" ? (
                    <button onClick={() => void stream({ regenerate: true })} className="mt-1 font-medium underline underline-offset-2">Retry</button>
                  ) : null}
                </div>
                <button aria-label="Dismiss" onClick={() => setError(null)} className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-3 pb-3 md:px-6 md:pb-5">
          <div className="mx-auto w-full max-w-3xl">
            {(docs.length > 0 || uploading) && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {docs.map((d) => (
                  <span key={d.id} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-card py-1 pr-1 pl-2 text-xs shadow-xs">
                    <span className="rounded bg-accent px-1 font-mono text-[10px] uppercase text-accent-foreground">{d.file_type}</span>
                    <span className="max-w-40 truncate">{d.name}</span>
                    <span className="text-muted-foreground">{d.word_count}w</span>
                    <span className="text-success" aria-label="Ready">●</span>
                    <button aria-label={`Remove ${d.name}`} onClick={() => rmMut.mutate(d.id)} className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-destructive">
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                {uploading && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border px-2 py-1 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" /> Reading {uploading}…
                  </span>
                )}
              </div>
            )}
            <div className="rounded-xl border border-input bg-card shadow-sm transition-shadow focus-within:border-ring focus-within:shadow-md">
              <textarea
                ref={textRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && prefs.enterToSend && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder={docs.length ? "Ask about your documents…" : "Ask a question, or attach a document first…"}
                aria-label="Message"
                className="field-sizing-content block max-h-48 min-h-12 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-[15px] outline-hidden placeholder:text-muted-foreground"
              />
              <div className="flex items-center justify-between px-2 pb-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={!!uploading}
                    aria-label="Attach document"
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                  >
                    <Paperclip className="size-4" /> <span className="hidden sm:inline">Attach</span>
                  </button>
                  <span className="font-mono text-[11px] text-muted-foreground">{used}/{MAX_WORDS} words</span>
                </div>
                {busy ? (
                  <button onClick={() => abortRef.current?.abort()} aria-label="Stop generating" className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
                    <Square className="size-3 fill-current" />
                  </button>
                ) : (
                  <button onClick={send} disabled={!input.trim()} aria-label="Send message" className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:opacity-30">
                    <ArrowUp className="size-4" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-2 hidden text-center text-[11px] text-muted-foreground sm:block">
              Answers are grounded in your attached documents. Verify important details.
            </p>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" data-testid="file-input" onChange={(e) => e.target.files && void handleFiles(e.target.files)} />
          </div>
        </div>
      </div>
      <HelpPanel open={helpOpen} onOpenChange={setHelpOpen} />
    </AppShell>
  );
}

function EmptyState({ hasDocs, uploading, onPick, onSuggest, onHelp }: { hasDocs: boolean; uploading: string | null; onPick: () => void; onSuggest: (q: string) => void; onHelp: () => void }) {
  const suggestions = ["Summarize this document in five bullet points", "What are the key dates or deadlines?", "List any action items mentioned", "What questions does this leave unanswered?"];
  if (hasDocs) {
    return (
      <div className="pt-10 md:pt-16">
        <h2 className="text-lg font-semibold tracking-tight">Your document is ready.</h2>
        <p className="mt-1 text-sm text-muted-foreground">Ask anything about it, or start with one of these.</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {suggestions.map((s) => (
            <button key={s} onClick={() => onSuggest(s)} className="rounded-lg border border-border bg-card px-3.5 py-3 text-left text-sm shadow-xs transition-colors hover:border-ring">
              {s}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="pt-10 md:pt-16">
      <h2 className="text-lg font-semibold tracking-tight">Ask questions about a document.</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Attach a PDF, Word or text file up to {MAX_WORDS.toLocaleString()} words. Answers come from what's in the file, and Fluorine will tell you when something isn't there.
      </p>
      <button
        onClick={onPick}
        disabled={!!uploading}
        className={cn("mt-6 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center transition-colors hover:border-ring hover:bg-accent/40")}
      >
        {uploading ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <Upload className="size-5 text-muted-foreground" />}
        <span className="text-sm font-medium">{uploading ? `Reading ${uploading}…` : "Drop a file here or click to browse"}</span>
        <span className="font-mono text-[11px] text-muted-foreground">PDF · DOCX · TXT — max {MAX_WORDS.toLocaleString()} words</span>
      </button>
      <button onClick={onHelp} className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <CircleHelp className="size-4" /> New here? Ask how documents and models work
      </button>
    </div>
  );
}
