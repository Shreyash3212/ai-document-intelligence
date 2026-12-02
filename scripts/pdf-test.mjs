import { readFile } from "node:fs/promises";
import { extractText, getDocumentProxy } from "unpdf";

const buffer = await readFile(process.argv[2]);
const pdf = await getDocumentProxy(new Uint8Array(buffer));
const { totalPages, text } = await extractText(pdf, { mergePages: true });

console.log({ totalPages, chars: text.length, preview: text.slice(0, 80) });
await pdf.destroy?.();