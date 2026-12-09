import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { Markdown } from "./Markdown";
import { cn } from "@/lib/utils";

type Props = {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  streaming?: boolean;
  showTimestamp: boolean;
  onRegenerate?: () => void;
};

export function MessageItem({ role, content, createdAt, streaming, showTimestamp, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const time = createdAt ? format(new Date(createdAt), "HH:mm") : null;

  if (role === "user") {
    return (
      <div className="flex flex-col items-end gap-1" data-testid="user-message">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-secondary-foreground">
          {content}
        </div>
        {showTimestamp && time && <span className="px-1 font-mono text-[11px] text-muted-foreground">{time}</span>}
      </div>
    );
  }
  return (
    <div className="group flex gap-3" data-testid="assistant-message">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-[11px] font-semibold text-primary">M</div>
      <div className="min-w-0 flex-1">
        {content ? (
          <Markdown>{content}</Markdown>
        ) : (
          <div className="flex h-6 items-center gap-1" aria-label="Assistant is typing">
            {[0, 1, 2].map((i) => (
              <span key={i} className="typing-dot size-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 160}ms` }} />
            ))}
          </div>
        )}
        {!streaming && content && (
          <div className={cn("mt-1.5 flex items-center gap-0.5 text-muted-foreground")}>
            <button onClick={copy} aria-label="Copy response" className="rounded p-1.5 hover:bg-accent hover:text-foreground">
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            </button>
            {onRegenerate && (
              <button onClick={onRegenerate} aria-label="Regenerate response" className="rounded p-1.5 hover:bg-accent hover:text-foreground">
                <RotateCcw className="size-3.5" />
              </button>
            )}
            {showTimestamp && time && <span className="ml-1.5 font-mono text-[11px]">{time}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
