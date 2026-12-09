import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { AppShell } from "@/components/app/AppShell";
import { apiConfigQuery } from "@/lib/queries";
import { clearApiConfig, saveApiConfig, testApiConnection } from "@/lib/settings.functions";
import { OPENAI_MODELS } from "@/lib/types";
import { usePrefs } from "@/lib/preferences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Margin" },
      { name: "description", content: "Configure your AI provider, API key and model for Margin." },
      { property: "og:title", content: "Settings — Margin" },
      { property: "og:description", content: "Configure your AI provider, API key and model for Margin." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const config = useQuery(apiConfigQuery());
  const save = useServerFn(saveApiConfig);
  const test = useServerFn(testApiConnection);
  const clear = useServerFn(clearApiConfig);
  const [prefs, setPrefs] = usePrefs();

  const [apiKey, setApiKey] = useState("");
  const [show, setShow] = useState(false);
  const [model, setModel] = useState("gpt-4o-mini");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => { if (config.data) setModel(config.data.model); }, [config.data]);

  const saveMut = useMutation({
    mutationFn: () => save({ data: { provider: "openai", model, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) } }),
    onSuccess: async (r) => {
      if (!r.ok) { toast.error(r.error); return; }
      setApiKey("");
      setResult(null);
      await qc.invalidateQueries({ queryKey: ["api-config"] });
      toast.success("Settings saved");
    },
    onError: () => toast.error("Couldn't save settings."),
  });
  const testMut = useMutation({
    mutationFn: () => test({ data: { model, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) } }),
    onSuccess: async (r) => { setResult(r); await qc.invalidateQueries({ queryKey: ["api-config"] }); },
    onError: () => setResult({ ok: false, message: "Couldn't run the test." }),
  });
  const clearMut = useMutation({
    mutationFn: () => clear(),
    onSuccess: async () => { setResult(null); setApiKey(""); await qc.invalidateQueries({ queryKey: ["api-config"] }); toast.success("API configuration removed"); },
  });

  const cfg = config.data;

  return (
    <AppShell header={<h1 className="text-sm font-medium">Settings</h1>}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl space-y-10 px-4 py-8 md:px-6">
          <section>
            <h2 className="text-base font-semibold tracking-tight">AI provider</h2>
            <p className="mt-1 text-sm text-muted-foreground">Margin uses your own API key. Requests go from our server straight to the provider.</p>

            <div className="mt-5 divide-y divide-border rounded-lg border border-border bg-card shadow-xs">
              <div className="grid gap-2 p-4 sm:grid-cols-[160px_1fr] sm:items-center">
                <Label>Provider</Label>
                <Select value="openai" disabled>
                  <SelectTrigger aria-label="Provider"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="openai">OpenAI</SelectItem></SelectContent>
                </Select>
              </div>

              <div className="grid gap-2 p-4 sm:grid-cols-[160px_1fr] sm:items-start">
                <Label htmlFor="api-key" className="sm:pt-2.5">API key</Label>
                <div>
                  {cfg?.configured && (
                    <p className="mb-2 flex items-center gap-2 text-sm">
                      <span className="font-mono">{cfg.keyHint}</span>
                      <span className="text-muted-foreground">saved</span>
                      {cfg.lastTestedAt && (
                        <span className={cfg.lastTestOk ? "text-success" : "text-destructive"}>
                          · {cfg.lastTestOk ? "working" : "failed"} {formatDistanceToNow(new Date(cfg.lastTestedAt), { addSuffix: true })}
                        </span>
                      )}
                    </p>
                  )}
                  <div className="relative">
                    <Input
                      id="api-key"
                      type={show ? "text" : "password"}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={cfg?.configured ? "Enter a new key to replace it" : "sk-..."}
                      value={apiKey}
                      onChange={(e) => { setApiKey(e.target.value); setResult(null); }}
                      className="pr-10 font-mono"
                    />
                    <button type="button" aria-label={show ? "Hide key" : "Show key"} onClick={() => setShow(!show)} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground">
                      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="mt-px size-3.5 shrink-0" />
                    Encrypted on the server. It's never sent back to your browser.
                  </p>
                </div>
              </div>

              <div className="grid gap-2 p-4 sm:grid-cols-[160px_1fr] sm:items-center">
                <Label>Model</Label>
                <Select value={model} onValueChange={(v) => { setModel(v); setResult(null); }}>
                  <SelectTrigger aria-label="Model"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OPENAI_MODELS.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.label} <span className="text-muted-foreground">— {m.note}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {result && (
                <div role="status" className={`flex items-start gap-2 p-4 text-sm ${result.ok ? "text-success" : "text-destructive"}`}>
                  {result.ok ? <CheckCircle2 className="mt-px size-4 shrink-0" /> : <XCircle className="mt-px size-4 shrink-0" />}
                  <span>{result.message}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 p-4">
                <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending || (!cfg?.configured && !apiKey.trim())}>
                  {saveMut.isPending && <Loader2 className="animate-spin" />} Save
                </Button>
                <Button variant="outline" onClick={() => testMut.mutate()} disabled={testMut.isPending || (!cfg?.configured && !apiKey.trim())}>
                  {testMut.isPending && <Loader2 className="animate-spin" />} Test connection
                </Button>
                {cfg?.configured && (
                  <Button variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => clearMut.mutate()} disabled={clearMut.isPending}>
                    Remove key
                  </Button>
                )}
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-base font-semibold tracking-tight">Preferences</h2>
            <p className="mt-1 text-sm text-muted-foreground">Saved on this device.</p>
            <div className="mt-5 divide-y divide-border rounded-lg border border-border bg-card shadow-xs">
              <label className="flex items-center justify-between gap-4 p-4">
                <span>
                  <span className="block text-sm font-medium">Press Enter to send</span>
                  <span className="block text-xs text-muted-foreground">Use Shift + Enter for a new line.</span>
                </span>
                <Switch checked={prefs.enterToSend} onCheckedChange={(v) => setPrefs({ enterToSend: v })} />
              </label>
              <label className="flex items-center justify-between gap-4 p-4">
                <span className="text-sm font-medium">Show message timestamps</span>
                <Switch checked={prefs.showTimestamps} onCheckedChange={(v) => setPrefs({ showTimestamps: v })} />
              </label>
            </div>
          </section>

          <section className="text-xs text-muted-foreground">
            <p>Your chats and documents are tied to this browser without an account. Clearing cookies starts a fresh workspace.</p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
