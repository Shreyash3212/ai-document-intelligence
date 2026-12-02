function normalize(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function verifyEvidence(documentText: string, quotes: string[]): string[] {
  const haystack = normalize(documentText);

  return quotes
    .map((quote) => quote.trim())
    .filter((quote) => quote.length >= 5 && quote.length <= 400)
    .filter((quote) => haystack.includes(normalize(quote)))
    .slice(0, 3);
}