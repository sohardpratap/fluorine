import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, MessageSquare, Plus, Settings, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { conversationQuery, conversationsQuery, apiConfigQuery } from "@/lib/queries";
import { deleteConversation } from "@/lib/chat.functions";
import { removeDocument } from "@/lib/documents.functions";
import { MAX_WORDS } from "@/lib/limits";
import { LogoMark } from "./Logo";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

export function Sidebar({ activeId, onNavigate }: { activeId?: string; onNavigate?: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const convs = useQuery(conversationsQuery());
  const active = useQuery({ ...conversationQuery(activeId ?? ""), enabled: !!activeId });
  const config = useQuery(apiConfigQuery());
  const del = useServerFn(deleteConversation);
  const rmDoc = useServerFn(removeDocument);

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: async (_r, id) => {
      await qc.invalidateQueries({ queryKey: ["conversations"] });
      if (id === activeId) navigate({ to: "/", search: {} });
      toast.success("Conversation deleted");
    },
  });
  const rmMut = useMutation({
    mutationFn: (id: string) => rmDoc({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["conversation", activeId] }),
  });

  const docs = active.data?.documents ?? [];
  const used = docs.reduce((s, d) => s + d.word_count, 0);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <LogoMark />
        <span className="text-[15px] font-semibold tracking-tight">Fluorine</span>
      </div>
      <div className="px-3">
        <Link
          to="/"
          search={{}}
          onClick={onNavigate}
          className="flex w-full items-center gap-2 rounded-md border border-sidebar-border bg-background px-3 py-2 text-sm font-medium shadow-xs transition-colors hover:bg-sidebar-accent"
        >
          <Plus className="size-4" /> New chat
        </Link>
      </div>

      <nav className="mt-5 min-h-0 flex-1 overflow-y-auto px-2" aria-label="Recent conversations">
        <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Recent</p>
        {convs.isPending && <div className="space-y-1.5 px-2">{[0, 1, 2].map((i) => <div key={i} className="h-7 animate-pulse rounded bg-sidebar-accent" />)}</div>}
        {convs.data?.length === 0 && <p className="px-2 py-1 text-sm text-muted-foreground">No conversations yet.</p>}
        <ul className="space-y-0.5">
          {convs.data?.map((c) => (
            <li key={c.id} className="group relative">
              <Link
                to="/"
                search={{ c: c.id }}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-sm transition-colors hover:bg-sidebar-accent",
                  c.id === activeId && "bg-sidebar-accent font-medium",
                )}
              >
                <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{c.title}</span>
              </Link>
              <button
                aria-label={`Delete ${c.title}`}
                onClick={() => delMut.mutate(c.id)}
                className="absolute top-1/2 right-1 -translate-y-1/2 rounded p-1 text-muted-foreground opacity-100 hover:bg-background hover:text-destructive md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section className="border-t border-sidebar-border px-2 py-3" aria-label="Documents">
        <div className="flex items-baseline justify-between px-2 pb-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Documents</p>
          {activeId && <span className="font-mono text-[11px] text-muted-foreground">{used}/{MAX_WORDS}</span>}
        </div>
        {docs.length === 0 ? (
          <p className="px-2 text-sm text-muted-foreground">{activeId ? "No documents in this chat." : "Upload a file to begin."}</p>
        ) : (
          <ul className="space-y-0.5">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-accent">
                <FileText className="size-3.5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{d.name}</span>
                <button aria-label={`Remove ${d.name}`} onClick={() => rmMut.mutate(d.id)} className="rounded p-0.5 text-muted-foreground hover:text-destructive">
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex items-center gap-1 border-t border-sidebar-border p-2">
        <Link
          to="/settings"
          onClick={onNavigate}
          className="flex flex-1 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-sidebar-accent"
          activeProps={{ className: "bg-sidebar-accent font-medium" }}
        >
          <Settings className="size-4" />
          <span className="flex-1">Settings</span>
          <span className={cn("size-1.5 rounded-full", config.data?.configured && config.data.lastTestOk !== false ? "bg-success" : "bg-warning")} aria-hidden="true" />
          <span className="sr-only">{config.data?.configured ? "API key configured" : "API key missing"}</span>
        </Link>
        <ThemeToggle />
      </div>
    </div>
  );
}
