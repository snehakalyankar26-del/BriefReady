import type { Item } from "./schema";

export interface QuoteMatch {
  quote: string;
  start: number;
  end: number;
}

const CURLY_QUOTE_MAP: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
};

function normalizeChar(ch: string): string {
  return CURLY_QUOTE_MAP[ch] ?? ch;
}

interface NormalizedSource {
  text: string;
  origIndices: number[];
}

function buildNormalizedSource(source: string): NormalizedSource {
  const normChars: string[] = [];
  const origIndices: number[] = [];

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      if (normChars.length > 0 && normChars[normChars.length - 1] !== " ") {
        normChars.push(" ");
        origIndices.push(i);
      }
    } else {
      normChars.push(normalizeChar(ch));
      origIndices.push(i);
    }
  }

  if (normChars.length > 0 && normChars[normChars.length - 1] === " ") {
    normChars.pop();
    origIndices.pop();
  }

  return {
    text: normChars.join(""),
    origIndices,
  };
}

export function normalizeForQuoteMatch(input: string): string {
  return buildNormalizedSource(input).text;
}

/**
 * Finds `candidateQuote` inside `sourceText`, normalizing only whitespace and curly quotes,
 * and maps `start` and `end` offsets back to the original `sourceText`.
 */
export function findVerifiedQuote(
  sourceText: string,
  candidateQuote: string | null | undefined,
  preferredStart?: number | null
): QuoteMatch | null {
  if (!sourceText || !candidateQuote) {
    return null;
  }

  const normalizedQuote = normalizeForQuoteMatch(candidateQuote);
  if (!normalizedQuote) {
    return null;
  }

  const normalizedSource = buildNormalizedSource(sourceText);
  if (!normalizedSource.text) {
    return null;
  }

  const matches: QuoteMatch[] = [];
  let searchFrom = 0;

  while (searchFrom <= normalizedSource.text.length - normalizedQuote.length) {
    const matchIdx = normalizedSource.text.indexOf(normalizedQuote, searchFrom);
    if (matchIdx === -1) break;

    const start = normalizedSource.origIndices[matchIdx];
    const end =
      normalizedSource.origIndices[matchIdx + normalizedQuote.length - 1] + 1;

    matches.push({
      quote: sourceText.slice(start, end),
      start,
      end,
    });

    searchFrom = matchIdx + 1;
  }

  if (matches.length === 0) {
    return null;
  }

  if (typeof preferredStart === "number" && preferredStart >= 0) {
    let closest = matches[0];
    let bestDiff = Math.abs(closest.start - preferredStart);
    for (const m of matches) {
      const diff = Math.abs(m.start - preferredStart);
      if (diff < bestDiff) {
        bestDiff = diff;
        closest = m;
      }
    }
    return closest;
  }

  return matches[0];
}

const NEGATION_PATTERN =
  /\b(no|not|without|skip|exclude|excluding|don't\s+need|do\s+not\s+need|won't\s+need|not\s+needed|not\s+required)\b/i;

const OPTIONAL_PATTERN =
  /\b(maybe|perhaps|possibly|eventually|later|down\s+the\s+line|phase\s*2|nice\s+to\s+have|if\s+possible|optional)\b/i;

export function isNegatedText(text: string): boolean {
  return NEGATION_PATTERN.test(text);
}

export function isOptionalText(text: string): boolean {
  return OPTIONAL_PATTERN.test(text);
}

/**
 * Enforces non-negotiable verification invariants on an item against `sourceText`:
 * - User edits keep `source: "user"` and have no client quote.
 * - Missing items never carry a quote or offsets.
 * - Confirmed items MUST have a verified exact substring quote in `sourceText`;
 *   otherwise status is downgraded to `assumed`, quote is cleared, and `needsCheck` is set.
 * - Negated or optional quotes cannot remain confirmed deliverables/features.
 * - Assumed items with a quote must also have that quote verified; if not found, clear quote + `needsCheck`.
 */
export function verifyItemAgainstSource(item: Item, sourceText: string): Item {
  if (item.source === "user") {
    return {
      ...item,
      quote: null,
      start: null,
      end: null,
    };
  }

  if (item.status === "missing") {
    return {
      ...item,
      quote: null,
      start: null,
      end: null,
      needsCheck: false,
    };
  }

  const verified = findVerifiedQuote(sourceText, item.quote, item.start);

  if (item.status === "confirmed") {
    if (!verified) {
      return {
        ...item,
        status: "assumed",
        quote: null,
        start: null,
        end: null,
        needsCheck: true,
        reason: item.reason
          ? `Needs your check — quote could not be verified in source. (${item.reason})`
          : "Needs your check — quote could not be verified in source.",
        question:
          item.question.trim() ||
          `Can you confirm this requirement in writing: "${item.text}"?`,
      };
    }

    // Guard: negations and tentative options must never become confirmed deliverables/features
    if (
      (item.category === "deliverable" || item.category === "feature") &&
      (isNegatedText(verified.quote) || isNegatedText(item.text))
    ) {
      return {
        ...item,
        category: "constraint",
        status: "confirmed",
        text: item.text.toLowerCase().startsWith("excluded")
          ? item.text
          : `Excluded: ${item.text}`,
        quote: verified.quote,
        start: verified.start,
        end: verified.end,
        needsCheck: false,
        reason: "Client explicitly excluded this item (negation detected).",
        question: "",
      };
    }

    if (
      (item.category === "deliverable" || item.category === "feature") &&
      (isOptionalText(verified.quote) || isOptionalText(item.text))
    ) {
      return {
        ...item,
        status: "assumed",
        quote: verified.quote,
        start: verified.start,
        end: verified.end,
        needsCheck: false,
        reason: "Client framed this as optional or future scope, not a confirmed deliverable.",
        question:
          item.question.trim() ||
          `Should "${verified.quote}" be included in v1, or left out of scope for later?`,
      };
    }

    return {
      ...item,
      quote: verified.quote,
      start: verified.start,
      end: verified.end,
      needsCheck: false,
    };
  }

  // status === "assumed"
  if (item.quote && !verified) {
    return {
      ...item,
      quote: null,
      start: null,
      end: null,
      needsCheck: true,
      reason: item.reason
        ? `Needs your check — ${item.reason}`
        : "Needs your check — quote could not be verified in source.",
    };
  }

  if (verified) {
    return {
      ...item,
      quote: verified.quote,
      start: verified.start,
      end: verified.end,
      needsCheck: false,
    };
  }

  return {
    ...item,
    quote: null,
    start: null,
    end: null,
    needsCheck: true,
    reason: item.reason || "Needs your check",
  };
}

export function verifyItemsAgainstSource(
  items: Item[],
  sourceText: string
): Item[] {
  return items.map((item) => verifyItemAgainstSource(item, sourceText));
}
