import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { ModelOption } from "@/lib/providers";
import { cn } from "@/lib/utils";

export function ModelPicker({ models, value, onChange }: { models: ModelOption[]; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = models.find((m) => m.id === value);
  const free = models.filter((m) => m.free);
  const paid = models.filter((m) => !m.free);
  const item = (m: ModelOption) => (
    <CommandItem key={m.id} value={`${m.name} ${m.id}`} onSelect={() => { onChange(m.id); setOpen(false); }}>
      <Check className={cn("size-4", m.id === value ? "opacity-100" : "opacity-0")} />
      <span className="min-w-0 flex-1 truncate">{m.name}</span>
      {m.free && <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-success uppercase">Free</span>}
    </CommandItem>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" role="combobox" aria-expanded={open} aria-label="Model"
          className="flex h-9 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-left text-sm shadow-xs">
          <span className="min-w-0 flex-1 truncate">{current?.name ?? value}</span>
          {current?.free && <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success uppercase">Free</span>}
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder={`Search ${models.length} models…`} />
          <CommandList className="max-h-72">
            <CommandEmpty>No model found.</CommandEmpty>
            {free.length > 0 && <CommandGroup heading="Free">{free.map(item)}</CommandGroup>}
            {paid.length > 0 && <CommandGroup heading={free.length ? "Paid" : "Models"}>{paid.map(item)}</CommandGroup>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
