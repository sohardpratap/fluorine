import { unzipSync, strFromU8 } from "fflate";
import type { DocType } from "./limits";

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
}

function extractDocx(bytes: Uint8Array): string {
  const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("Not a valid DOCX file.");
  const s = strFromU8(xml)
    .replace(/<w:tab\/>/g, " ")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n");
  const out: string[] = [];
  const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|\n/g;
  let m;
  while ((m = re.exec(s))) out.push(m[1] !== undefined ? decodeXml(m[1]) : "\n");
  return out.join("");
}

async function extractPdf(bytes: Uint8Array): Promise<string> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

export async function extractText(type: DocType, bytes: Uint8Array): Promise<string> {
  let text: string;
  if (type === "txt") text = new TextDecoder().decode(bytes);
  else if (type === "docx") text = extractDocx(bytes);
  else text = await extractPdf(bytes);
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
