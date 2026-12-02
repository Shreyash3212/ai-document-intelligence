export function splitForAnalysis(text: string, maxChars: number): string[] {
  const sections: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);

    if (end < text.length) {
      const window = text.slice(start, end);
      const breakAt = Math.max(
        window.lastIndexOf("\n\n"),
        window.lastIndexOf("\n"),
        window.lastIndexOf(". "),
      );

      if (breakAt > maxChars * 0.5) {
        end = start + breakAt + 1;
      }
    }

    const section = text.slice(start, end).trim();
    if (section.length > 0) sections.push(section);
    start = end;
  }

  return sections;
}