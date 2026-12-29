// Turns a resume file into plain text on this computer. The file itself is never saved or sent anywhere.
// Loaded only when a file is picked, because the PDF reader is large.
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.min.mjs";

const MAX_BYTES = 10 * 1024 * 1024, MAX_PAGES = 15, MAX_TEXT = 20_000;
class ResumeError extends Error {}

async function pdfText(bytes) {
  GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.js", import.meta.url).href;
  const task = getDocument({ data: bytes, useSystemFonts: false, disableFontFace: true, isEvalSupported: false });
  try {
    const pdf = await task.promise, pages = [];
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      pages.push(items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join(""));
    }
    return pages.join("\n\n");
  } catch (error) {
    throw new ResumeError(error?.name === "PasswordException" ? "This PDF has a password. Save a copy without one, or paste the text." : "Couldn't read this PDF. Try a Word file, or paste the text.");
  } finally {
    await task.destroy();
  }
}

/** A .docx is a zip. This finds one file inside it. */
async function unzip(bytes, name) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), decode = (a, n) => new TextDecoder().decode(bytes.subarray(a, a + n));
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return null;
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0 && view.getUint32(at, true) === 0x02014b50; i--) {
    const [size, nameLength, extra, comment] = [view.getUint32(at + 20, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true)];
    if (decode(at + 46, nameLength) === name) {
      const local = view.getUint32(at + 42, true), from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(from, from + size);
      if (view.getUint16(at + 10, true) === 0) return new TextDecoder().decode(data);
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    at += 46 + nameLength + extra + comment;
  }
  return null;
}

async function docxText(bytes) {
  const xml = await unzip(bytes, "word/document.xml").catch(() => null);
  if (!xml) throw new ResumeError("Couldn't read this Word file. Try a PDF, or paste the text.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return [...doc.getElementsByTagName("w:p")].map((p) => [...p.getElementsByTagName("*")]
    // A text box holds paragraphs of its own, which are read separately.
    .filter((e) => /^w:(t|tab|br|cr)$/.test(e.tagName) && e.closest("p") === p && e.parentElement.tagName !== "w:tabs")
    .map((e) => (e.tagName === "w:t" ? e.textContent : e.tagName === "w:tab" ? " " : "\n")).join("")).join("\n");
}

export async function readResume(file) {
  try {
    if (file.size > MAX_BYTES) throw new ResumeError("This file is over 10 MB. Try a smaller one, or paste the text.");
    const type = file.name.toLowerCase().split(".").pop();
    if (!["pdf", "docx", "txt", "md"].includes(type)) throw new ResumeError(type === "doc" ? "Older .doc files can't be read. Save it as PDF or .docx, then upload that." : "Upload a PDF, Word (.docx) or text file.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const raw = type === "pdf" ? await pdfText(bytes) : type === "docx" ? await docxText(bytes) : new TextDecoder().decode(bytes);
    const text = raw.replace(/\0/g, "").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXT);
    if (text.length < 40) throw new ResumeError("No text found in this file. It may be a scan, so paste the text instead.");
    return { text };
  } catch (error) {
    return { error: error instanceof ResumeError ? error.message : "Couldn't read this file. Paste the text instead." };
  }
}
