import { useEffect, useState } from "react";

// Non-sensitive UI preferences only; credentials never touch browser storage.
export type Prefs = { enterToSend: boolean; showTimestamps: boolean };
const KEY = "margin_prefs";
const DEFAULTS: Prefs = { enterToSend: true, showTimestamps: true };

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<Prefs>) });
    } catch { /* ignore */ }
  }, []);
  const update = (p: Partial<Prefs>) =>
    setPrefs((prev) => {
      const next = { ...prev, ...p };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  return [prefs, update] as const;
}
