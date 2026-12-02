export function normalizeText(raw: string): string {
  const unified = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

  const cleaned = Array.from(unified)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code === 9 || code === 10 || (code >= 32 && code !== 127);
    })
    .join("");

  return cleaned
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}