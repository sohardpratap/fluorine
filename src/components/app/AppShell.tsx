import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Sidebar } from "./Sidebar";

export function AppShell({ activeId, header, children }: { activeId?: string; header: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border md:block">
        <Sidebar {...(activeId ? { activeId } : {})} />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Sidebar {...(activeId ? { activeId } : {})} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 md:px-5">
          <button aria-label="Open navigation" onClick={() => setOpen(true)} className="rounded-md p-1.5 hover:bg-accent md:hidden">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">{header}</div>
        </header>
        {children}
      </main>
    </div>
  );
}
