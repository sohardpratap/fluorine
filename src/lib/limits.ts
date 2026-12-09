// Client-safe document rules shared by the upload UI and the server.
export const MAX_WORDS = 1000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = ["pdf", "docx", "txt"] as const;
export type DocType = (typeof ACCEPTED_EXTENSIONS)[number];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function fileTypeOf(name: string): DocType | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return (ACCEPTED_EXTENSIONS as readonly string[]).includes(ext) ? (ext as DocType) : null;
}

/** The word limit applies to all documents attached to one chat combined. */
export function checkWordBudget(existingWords: number, incomingWords: number) {
  const remaining = Math.max(0, MAX_WORDS - existingWords);
  return { ok: incomingWords <= remaining, remaining };
}
