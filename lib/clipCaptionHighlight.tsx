import type { ReactNode } from "react";

function normWord(w: string): string {
  return w.toLowerCase().replace(/[^\w']/g, "");
}

function quoteKeywords(quote: string): Set<string> {
  const set = new Set<string>();
  const q = quote.replace(/\s+/g, " ").trim().toLowerCase();
  for (const raw of q.split(/\s+/)) {
    const w = normWord(raw);
    if (w.length >= 3) set.add(w);
  }
  return set;
}

function wordMatches(word: string, keywords: Set<string>): boolean {
  if (keywords.has(word)) return true;
  for (const k of keywords) {
    if (word.length >= 4 && (word.includes(k) || k.includes(word))) return true;
  }
  return false;
}

export function highlightQuoteWordsHtml(
  line: string,
  quoteText: string,
  captionStyle: string,
): ReactNode {
  const keywords = quoteKeywords(quoteText);
  if (keywords.size === 0) return line;

  return line.split(/(\s+)/).map((token, i) => {
    if (!token.trim()) return token;
    const w = normWord(token);
    if (w.length >= 3 && wordMatches(w, keywords)) {
      return (
        <span
          key={`${i}-${w}`}
          className={`pv-caption-word-highlight is-style-${captionStyle}`}
        >
          {token}
        </span>
      );
    }
    return token;
  });
}