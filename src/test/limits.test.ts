import { describe, expect, it } from "vitest";
import { checkWordBudget, countWords, fileTypeOf, MAX_WORDS } from "@/lib/limits";

describe("document limits", () => {
  it("limit is 1,000 words", () => expect(MAX_WORDS).toBe(1000));
  it("counts words across whitespace", () => expect(countWords("  one two\n\nthree\tfour ")).toBe(4));
  it("accepts exactly 1,000 words and rejects 1,001", () => {
    expect(checkWordBudget(0, 1000).ok).toBe(true);
    expect(checkWordBudget(0, 1001).ok).toBe(false);
  });
  it("counts words already attached to the chat", () => {
    expect(checkWordBudget(600, 401)).toEqual({ ok: false, remaining: 400 });
  });
  it("only PDF, DOCX and TXT are accepted", () => {
    expect(fileTypeOf("a.PDF")).toBe("pdf");
    expect(fileTypeOf("a.docx")).toBe("docx");
    expect(fileTypeOf("a.doc")).toBeNull();
  });
});
