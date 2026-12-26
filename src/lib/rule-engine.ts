import type {
  AnalyzeMode,
  AnalyzeResponse,
  ClientMessage,
  DecisionKey,
  Item,
  ItemCategory,
  ItemImpact,
  ProjectType,
} from "./schema";
import {
  ASSET_WORD,
  BARE_AMOUNT,
  BARE_PERIOD,
  CALENDAR_DATE,
  CONCEPTS,
  CONTENT_OWNER,
  CORRECTION_SOURCE,
  DURATION,
  INJECTION,
  INTENT,
  MONEY,
  PAGE_COUNT,
  RELATIVE_DATE,
  THOUSANDS,
  WEEKDAY,
  REVISIONS,
  conceptIdsIn,
  detectLanguage,
  hasCorrection,
  hasNegation,
  hasOptionalWording,
  isBareCorrection,
  isOnlyNotNow,
  isTellLater,
  isBareNegation,
  stripNegationIdioms,
  toAsciiDigits,
  words,
} from "./lexicon";
import { findRequested } from "./requests";

interface ClauseSpan {
  text: string;
  start: number;
  end: number;
}

export function detectProjectType(text: string): ProjectType {
  const lower = text.toLowerCase();
  if (words("aplicación|ऐप|एप").test(text)) return "app";
  if (words("sitio\\s+web|página\\s+web|वेबसाइट|वेब\\s+साइट").test(text)) return "website";
  if (
    /\b(mobile\s+app|ios|android|react\s+native|flutter|app\s+store|play\s+store|tablet\s+app)\b/.test(
      lower
    )
  ) {
    return "app";
  }
  if (
    /\b(logo|brand\s+identity|branding|brochure|poster|flyer|packaging|illustration|ui\s+kit)\b/.test(
      lower
    ) &&
    !/\b(website|site|web\s+app|landing\s+page)\b/.test(lower)
  ) {
    return "design";
  }
  if (
    /\b(website|web\s+site|webpage|landing\s+page|homepage|site|web\s+app|shopify|wordpress|ecommerce|e-commerce|vercel|domain|hosting)\b/.test(
      lower
    )
  ) {
    return "website";
  }
  return "other";
}

export function detectMixedOrHindiLanguage(text: string): boolean {
  const language = detectLanguage(text);
  return language === "hi" || language === "hinglish";
}

export function languageNotice(text: string): string | null {
  const language = detectLanguage(text);
  if (language === "en") return null;
  const lead =
    language === "es" ? "Spanish text detected." : "Mixed-language or Hindi text detected.";
  return `${lead} Offline rules understand common phrasing, not all of it — check each quote and add anything that was missed.`;
}

/** Words that start a new statement after a comma or "and" in run-on messages. */
const NEW_STATEMENT = [
  "no|not|maybe|perhaps|without|but|need|we|i|also|budget|deadline|launch|only|just",
  "hum|hume|humein|humko|shayad|sirf|bas",
  "हम|हमें|हमको|शायद|सिर्फ|बस|बजट",
  "queremos|necesitamos|quiero|quizás|quizá|también|solo|sólo|presupuesto",
].join("|");

const CONTRAST = "but|however|lekin|magar|पर|लेकिन|मगर|परंतु|किन्तु|pero|aunque";

const BOUNDARY = new RegExp(
  [
    // sentence ends (not decimals, not "Rs.")
    "[!?।॥\\n;¿¡]+",
    "(?<!(?<![\\p{L}])[Rr]s)\\.(?![\\d])",
    "…",
    // "not $5000, it is $3000"
    ",\\s+(?=(?:it['’]?s|it\\s+is|sino)(?![\\p{L}]))",
    // "… anymore just the catalogue", "… and like the budget was …"
    "\\s+(?=(?:just\\s+(?:the|a|an)|and\\s+like)\\s)",
    // contrast words
    `,?\\s+(?:${CONTRAST})(?![\\p{L}\\p{M}])\\s*`,
    // ", no …" / " and we …"
    `,\\s+(?=(?:(?:and|aur|और|y)\\s+)?(?:${NEW_STATEMENT})(?![\\p{L}\\p{M}]))`,
    `\\s+(?:and|aur|और|y)\\s+(?=(?:${NEW_STATEMENT})(?![\\p{L}\\p{M}]))`,
    // run-on voice notes: "… we need", "… chahiye <next thing>"
    "\\s+(?=(?:we|hume|humein|humko|हमें|हमको)\\s)(?<!(?<![\\p{L}])(?:and|aur|और|y|that|if|when|so|jo|ki|कि|जो))",
    "(?<=(?:chahiye|chaiye|चाहिए|चाहिये))\\s*,?\\s+(?!(?:hai|tha|thi|the|है|था|थी|थे)(?![\\p{L}\\p{M}]))",
    "(?<=(?<![\\p{L}\\p{M}])(?:nahi|nahin|nhi|नहीं))\\s*,\\s*",
    // verb-final Hinglish/Hindi: a new point starts right after the verb
    "(?<=(?<![\\p{L}])mat\\s(?:banana|karna|rakhna|dalna|karo|rakho|dalo|banao))\\s+",
    "(?<=(?<![\\p{L}])(?:hai|banana|karna|chahiye|है|बनाना|करना))\\s+(?=(?:budget|बजट)(?![\\p{L}\\p{M}]))",
    // spoken fillers separate points in voice notes
    "\\s+(?=(?:uh+|um+|eh|अं)(?![\\p{L}\\p{M}]))",
    "(?<=(?<![\\p{L}])(?:hata (?:do|dena|dijiye)|rehne do|हटा दीजिए|हटा दो|रहने दो))\\s*,\\s*",
    // self-corrections start their own clause
    `,?\\s+(?=(?:${CORRECTION_SOURCE})(?![\\p{L}\\p{M}]))`,
    `\\s+(?=(?:sirf|सिर्फ|solo|sólo)(?![\\p{L}\\p{M}]))`,
  ].join("|"),
  "giu"
);

/**
 * Splits text into sentence/sub-clause spans preserving exact character offsets.
 */
function extractClauseSpans(source: string): ClauseSpan[] {
  const spans: ClauseSpan[] = [];
  const boundaryRegex = new RegExp(BOUNDARY.source, BOUNDARY.flags);

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = boundaryRegex.exec(source)) !== null) {
    pushTrimmedSpan(source.slice(lastIndex, match.index), lastIndex, spans);
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) boundaryRegex.lastIndex += 1;
  }

  if (lastIndex < source.length) {
    pushTrimmedSpan(source.slice(lastIndex), lastIndex, spans);
  }

  return spans;
}

function pushTrimmedSpan(
  rawSlice: string,
  baseOffset: number,
  out: ClauseSpan[]
): void {
  const leadingMatch = /^\s*/.exec(rawSlice);
  const trailingMatch = /\s*$/.exec(rawSlice);
  const leadingLen = leadingMatch ? leadingMatch[0].length : 0;
  const trailingLen = trailingMatch ? trailingMatch[0].length : 0;
  const start = baseOffset + leadingLen;
  const end = baseOffset + rawSlice.length - trailingLen;

  if (end > start) {
    out.push({
      text: rawSlice.slice(leadingLen, rawSlice.length - trailingLen),
      start,
      end,
    });
  }
}

interface VagueRule {
  pattern: RegExp;
  category: ItemCategory;
  impact: ItemImpact;
  label: string;
  reason: (matched: string) => string;
  question: (matched: string) => string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    pattern: /\b(modern|simple|clean|nice|professional|user-friendly)\b/gi,
    category: "decision",
    impact: "low",
    label: "Subjective style term",
    reason: (m) =>
      `Vague style term ("${m}") has no shared definition without visual references.`,
    question: (m) =>
      `When you say "${m}", could you share 2–3 example links or references you like?`,
  },
  {
    pattern: /\b(fast|quickly|soon|asap|jaldi)\b/gi,
    category: "date",
    impact: "high",
    label: "Vague timeline wording",
    reason: (m) =>
      `Vague timing ("${m}") does not specify a calendar deadline or milestone date.`,
    question: (m) =>
      `You mentioned "${m}" — what exact launch date or target week are you aiming for?`,
  },
  {
    pattern: /\b(etc\.?|some|few)\b/gi,
    category: "feature",
    impact: "high",
    label: "Open-ended scope quantifier",
    reason: (m) =>
      `Open-ended wording ("${m}") leaves the exact number or list of items undefined.`,
    question: (m) =>
      `Could you list the exact items you had in mind for "${m}" so nothing gets left out?`,
  },
  {
    pattern: words(
      "moderno|moderna|sencillo|sencilla|bonito|bonita|elegante|सुंदर|अच्छा|अच्छी|आधुनिक|साधारण|sundar|accha\\s+sa|acha\\s+sa",
      "giu"
    ),
    category: "decision",
    impact: "low",
    label: "Subjective style term",
    reason: (m) =>
      `Vague style term ("${m}") has no shared definition without visual references.`,
    question: (m) =>
      `When you say "${m}", could you share 2–3 example links or references you like?`,
  },
  {
    pattern: words("जल्दी|जल्द|rápido|rapido|pronto|cuanto\\s+antes", "giu"),
    category: "date",
    impact: "high",
    label: "Vague timeline wording",
    reason: (m) =>
      `Vague timing ("${m}") does not specify a calendar deadline or milestone date.`,
    question: (m) =>
      `You mentioned "${m}" — what exact launch date or target week are you aiming for?`,
  },
];

interface DecisionDefinition {
  key: DecisionKey;
  category: ItemCategory;
  impact: ItemImpact;
  titleByType: Record<ProjectType, string>;
  questionByType: Record<ProjectType, string>;
  reason: string;
}

const REQUIRED_DECISIONS: DecisionDefinition[] = [
  {
    key: "pages_screens",
    category: "deliverable",
    impact: "high",
    titleByType: {
      website: "Exact list of pages or sections",
      app: "Exact list of screens and user flows",
      design: "Exact deliverable formats and sizes",
      other: "Exact list of deliverables",
    },
    questionByType: {
      website: "Which exact pages or sections should be included in this version?",
      app: "Which exact app screens and user flows are needed for the first release?",
      design: "Which exact design deliverables, sizes, and formats do you need?",
      other: "What are the exact deliverables expected at the end of the project?",
    },
    reason: "Pages or deliverable scope are not clearly specified.",
  },
  {
    key: "features",
    category: "feature",
    impact: "high",
    titleByType: {
      website: "Required site features and integrations",
      app: "Core app features and offline/sync behavior",
      design: "Usage context and interactive requirements",
      other: "Core functional requirements",
    },
    questionByType: {
      website:
        "Beyond static pages, what specific features (like forms, booking, search, or payments) are required?",
      app: "Which core features must work in v1, and are login or backend sync needed?",
      design: "Where will these designs be used (web, print, social) and are there special specs?",
      other: "What core features or behaviors must work on day one?",
    },
    reason: "Specific functional features are not fully defined.",
  },
  {
    key: "deadline",
    category: "date",
    impact: "high",
    titleByType: {
      website: "Concrete launch date or deadline",
      app: "Concrete beta / release deadline",
      design: "Concrete delivery deadline",
      other: "Concrete project deadline",
    },
    questionByType: {
      website: "What is your target launch date, and is there a fixed event driving it?",
      app: "What target date do you need the first testable build or store release by?",
      design: "By what exact date do you need the final design files delivered?",
      other: "What exact date do you need the completed work delivered?",
    },
    reason: "No concrete calendar date or fixed timeframe was stated.",
  },
  {
    key: "content_owner",
    category: "responsibility",
    impact: "medium",
    titleByType: {
      website: "Content owner (copy, photos, and media)",
      app: "Content & data owner (text, icons, seed data)",
      design: "Copy & brand assets owner",
      other: "Input materials & content owner",
    },
    questionByType: {
      website: "Who will provide the written copy, photos, and logo, and when will they be ready?",
      app: "Who will provide any copy, icons, or initial data needed for the app?",
      design: "Who will supply the final text copy and existing brand assets?",
      other: "Who is responsible for providing the source materials and text?",
    },
    reason: "It is unclear who will supply text, images, or other content.",
  },
  {
    key: "budget",
    category: "constraint",
    impact: "medium",
    titleByType: {
      website: "Budget range or cap",
      app: "Budget range or cap",
      design: "Budget range or cap",
      other: "Budget range or cap",
    },
    questionByType: {
      website: "Do you have a target budget range in mind so we can match the scope to it?",
      app: "What budget range are you working within for this first release?",
      design: "Do you have a target budget range allocated for this design work?",
      other: "What budget range are you aiming to stay within?",
    },
    reason: "No budget range or spending limit was mentioned.",
  },
  {
    key: "hosting_domain",
    category: "responsibility",
    impact: "medium",
    titleByType: {
      website: "Hosting and domain ownership",
      app: "App Store / Play Store accounts & backend hosting",
      design: "Final source files & handoff format",
      other: "Deployment environment & handoff",
    },
    questionByType: {
      website: "Do you already have a domain and hosting account, or should we recommend one?",
      app: "Do you already have Apple/Google developer accounts and backend hosting set up?",
      design: "Which file formats and source tools (e.g., Figma, SVG, print PDF) do you need at handoff?",
      other: "Where should the final work be deployed or handed over?",
    },
    reason: "Deployment, hosting, or handoff ownership is not stated.",
  },
  {
    key: "design_references",
    category: "decision",
    impact: "low",
    titleByType: {
      website: "Design references or brand guidelines",
      app: "UI references or brand guidelines",
      design: "Visual references or brand guidelines",
      other: "Style references or examples",
    },
    questionByType: {
      website: "Do you have brand guidelines or 2–3 reference websites whose style fits your brand?",
      app: "Do you have Figma designs, brand colors, or 2–3 reference apps you like?",
      design: "Can you share brand guidelines or 2–3 visual examples that fit the direction?",
      other: "Are there any existing examples or guidelines we should follow?",
    },
    reason: "No visual references or brand guidelines were provided.",
  },
  {
    key: "definition_of_done",
    category: "decision",
    impact: "medium",
    titleByType: {
      website: "Definition of done / launch checklist",
      app: "Definition of done / acceptance criteria",
      design: "Definition of done / final sign-off criteria",
      other: "Definition of done / acceptance criteria",
    },
    questionByType: {
      website: "What needs to be true for you to consider the website ready to launch?",
      app: "What must pass testing for you to sign off on the release?",
      design: "What criteria will you use to sign off on the final design deliverables?",
      other: "How will we both agree that the project is complete and ready for sign-off?",
    },
    reason: "Acceptance criteria or launch sign-off requirements are missing.",
  },
  {
    key: "revisions",
    category: "constraint",
    impact: "medium",
    titleByType: {
      website: "Revision rounds included",
      app: "Feedback & revision rounds included",
      design: "Revision rounds included",
      other: "Revision rounds included",
    },
    questionByType: {
      website: "How many rounds of review and revisions would you like included before launch?",
      app: "How should feedback and change requests be handled during the build?",
      design: "How many rounds of design revisions do you expect to need?",
      other: "How many rounds of revisions should be included in the scope?",
    },
    reason: "Number of revision rounds is not specified.",
  },
  {
    key: "maintenance",
    category: "responsibility",
    impact: "low",
    titleByType: {
      website: "Post-launch maintenance & updates",
      app: "Post-launch maintenance & OS updates",
      design: "Ongoing updates after handoff",
      other: "Post-delivery support & maintenance",
    },
    questionByType: {
      website: "After launch, will your team update the site or do you need ongoing maintenance?",
      app: "Who will handle bug fixes and OS updates after the app launches?",
      design: "Will you need ongoing design support after final files are handed over?",
      other: "Will you need ongoing support or maintenance after delivery?",
    },
    reason: "Post-launch support or maintenance expectations are not mentioned.",
  },
];

type Slot = "budget" | "deadline" | "pages_screens" | "revisions";

/** A value the client later replaced or withdrew. Kept visible, never confirmed. */
function supersede(item: Item, byQuote: string): void {
  item.status = "assumed";
  item.supersededBy = byQuote;
  item.reason = `Replaced by the client's later wording: "${byQuote}".`;
  item.question = "";
}

function amountOrDateKey(quote: string): string {
  return toAsciiDigits(quote).replace(/[^\d]/g, "");
}

function extractExplicitItems(
  text: string,
  clauses: ClauseSpan[],
  addressedDecisions: Set<DecisionKey>
): Item[] {
  const items: Item[] = [];
  let counter = 1;
  const nextId = (prefix: string) => `rule-${prefix}-${counter++}`;
  const active = (slot: Slot) =>
    items.filter((i) => i.decisionKey === slot && !i.supersededBy);

  let carriedCorrection = false;

  for (const clause of clauses) {
    // Ignore untrusted prompt-injection instructions inside client text
    if (INJECTION.test(clause.text)) {
      continue;
    }

    if (isBareCorrection(clause.text)) {
      carriedCorrection = true;
      continue;
    }
    const corrected = carriedCorrection || hasCorrection(clause.text);
    carriedCorrection = false;
    const askedAsQuestion = text.slice(clause.end).trimStart().startsWith("?");

    const push = (
      match: RegExpExecArray,
      prefix: string,
      fields: Pick<Item, "category" | "reason" | "impact"> &
        Partial<Item> & { label: string }
    ): Item => {
      const start = clause.start + match.index;
      const end = start + match[0].length;
      const { label, ...rest } = fields;
      const item: Item = {
        id: nextId(prefix),
        text: `${label}: ${match[0].trim()}`,
        status: "confirmed",
        quote: text.slice(start, end),
        source: "request",
        start,
        end,
        question: "",
        ...rest,
      };
      // A question is not an agreement, whatever it mentions.
      if (askedAsQuestion && item.status === "confirmed" && prefix !== "excl") {
        item.status = "assumed";
        item.reason = "Client asked this as a question; it is not agreed yet.";
        item.question = `Can you confirm: "${item.quote}"?`;
      }
      // A self-correction replaces the earlier value of the same kind.
      if (corrected && item.decisionKey) {
        for (const old of active(item.decisionKey as Slot)) supersede(old, item.quote ?? "");
      }
      items.push(item);
      return item;
    };

    const whole = () => {
      const m = /^[\s\S]+$/.exec(clause.text);
      return m as RegExpExecArray;
    };

    const pageCountMatch =
      /\b(\d+[-\s]pages?(?:\s+[a-z0-9-]+){0,5}\s+(?:websites?|sites?|web\s+apps?|landing\s+pages?)(?:\s*\([^)]+\))?|\d+[-\s]pages?(?:\s*\([^)]+\))?)/i.exec(
        clause.text
      ) ?? PAGE_COUNT.exec(clause.text);
    const dateMatch =
      /\b(?:by|before|launching\s+by|launch\s+on|(?:launch|target|delivery)?\s*date(?:\s+is)?|deadline(?:\s+is)?|due(?:\s+on)?|in)\s+(?:\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d+\s+(?:weeks?|days?|months?)|next\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\b/i.exec(
        clause.text
      ) ??
      CALENDAR_DATE.exec(clause.text) ??
      DURATION.exec(clause.text) ??
      RELATIVE_DATE.exec(clause.text);
    const budgetMatch = MONEY.exec(clause.text) ?? THOUSANDS.exec(clause.text);
    const revisionsMatch = REVISIONS.exec(clause.text);
    const mentioned = CONCEPTS.filter((c) => c.pattern.test(clause.text));

    // 1. Negations -> confirmed exclusion constraint (never deliverable/feature)
    if (hasNegation(clause.text) && !isOnlyNotNow(clause.text)) {
      // "15 June nahi" withdraws a value; it is not an excluded feature.
      const withdrawn = [dateMatch, budgetMatch, pageCountMatch, WEEKDAY.exec(clause.text)].filter(Boolean) as RegExpExecArray[];
      if (withdrawn.length > 0 && mentioned.length === 0) {
        for (const w of withdrawn) {
          const key = amountOrDateKey(w[0]);
          for (const old of items) {
            if (
              (old.decisionKey === "deadline" || old.decisionKey === "budget") &&
              !old.supersededBy &&
              amountOrDateKey(old.quote ?? "") === key
            ) {
              supersede(old, clause.text);
            }
          }
        }
        continue;
      }

      // "… actually no blog" removes an earlier "blog".
      const excluded = new Set(mentioned.map((c) => c.id));
      for (const old of items) {
        if (
          (old.category === "feature" || old.category === "deliverable") &&
          !old.supersededBy &&
          old.decisionKey !== "pages_screens" &&
          conceptIdsIn(old.quote ?? "").some((id) => excluded.has(id))
        ) {
          if (corrected) supersede(old, clause.text);
        }
      }

      if (isBareNegation(clause.text)) continue;

      // "We need a blog with no ads" asks for one thing and refuses another.
      const intent = INTENT.exec(clause.text);
      const without = /\b(?:with\s+no|without)\b/i.exec(clause.text);
      if (intent && without && intent.index < without.index) {
        push(whole(), "mixed", {
          label: "Check this",
          category: "feature",
          status: "assumed",
          reason: "This sentence both asks for something and refuses something.",
          question: `What exactly should be included and left out in "${clause.text}"?`,
          impact: "high",
        });
        continue;
      }

      push(whole(), "excl", {
        label: "Excluded",
        category: "constraint",
        reason: "Client explicitly excluded this item (negation detected).",
        impact: "medium",
      });
      continue;
    }

    // 2. Tentative / optional items -> unclear feature, never confirmed
    if (hasOptionalWording(clause.text) && !isTellLater(clause.text)) {
      push(whole(), "opt", {
        label: "Optional / future idea",
        category: "feature",
        status: "assumed",
        reason: "Client framed this as tentative ('maybe' / future phase), not confirmed v1 scope.",
        question: `Should "${clause.text}" be included in v1, or kept out of scope for later?`,
        impact: "high",
      });
      continue;
    }


    // 3. Explicit page count or named pages
    if (pageCountMatch) {
      addressedDecisions.add("pages_screens");
      push(pageCountMatch, "pages", {
        label: "Scope specified",
        category: "deliverable",
        reason: "Explicit page count/list stated by client.",
        impact: "high",
        decisionKey: "pages_screens",
      });
    }

    // 4. Explicit platforms (iOS and Android)
    const platformMatch = /\b(for\s+iOS(?:\s+and\s+Android)?|iOS\s+and\s+Android)\b/i.exec(
      clause.text
    );
    if (platformMatch) {
      addressedDecisions.add("pages_screens");
      push(platformMatch, "plat", {
        label: "Target platforms",
        category: "constraint",
        reason: "Target mobile platforms stated explicitly.",
        impact: "high",
      });
    }

    // 5. Explicit feature list ("Core features: ...") or concrete named items
    const coreFeaturesMatch = /\bcore\s+features?\s*:\s*([^.;\n]+)/i.exec(clause.text);
    const ownerMatch = CONTENT_OWNER.exec(clause.text);
    if (coreFeaturesMatch) {
      addressedDecisions.add("features");
      const item = push(coreFeaturesMatch, "feat", {
        label: "Core features stated",
        category: "feature",
        reason: "Client explicitly listed core features.",
        impact: "high",
        decisionKey: "features",
      });
      item.text = `Core features stated: ${coreFeaturesMatch[1].trim()}`;
    } else {
      for (const c of mentioned) {
        // A logo or photo the client will supply is content, not a deliverable.
        if (ownerMatch && c.pattern.test(ownerMatch[0])) continue;
        if (c.needsIntent) {
          // "a form on the website" mentions the site; it does not ask for one.
          const at = c.pattern.exec(clause.text) as RegExpExecArray;
          const onExisting = /\b(?:on|in|to|for)\s+(?:the|our|my)\s+$/i.test(clause.text.slice(0, at.index));
          if (!INTENT.test(clause.text) || pageCountMatch || onExisting) continue;
        }
        const match = c.pattern.exec(clause.text) as RegExpExecArray;
        if (c.category === "feature") addressedDecisions.add("features");
        push(match, "feat", {
          label: c.category === "feature" ? "Feature mentioned" : "Deliverable mentioned",
          category: c.category,
          status: askedAsQuestion ? "assumed" : "confirmed",
          reason: askedAsQuestion
            ? "Client asked about this; it is not yet a confirmed requirement."
            : "Concrete item explicitly named by client.",
          question: askedAsQuestion ? `Do you want "${match[0]}" included in this version?` : "",
          impact: "high",
          decisionKey: c.category === "feature" ? "features" : undefined,
        });
      }
    }

    // Things outside the fixed list, unless a concept above already covers the words.
    if (!coreFeaturesMatch && !askedAsQuestion && !ownerMatch) {
      for (const found of findRequested(clause.text)) {
        const start = clause.start + found.index;
        const end = start + found.text.length;
        const taken = items.some(
          (i) => i.start !== null && i.end !== null && start < i.end && i.start < end
        );
        if (taken) continue;
        addressedDecisions.add("features");
        push(Object.assign([found.text], { index: found.index }) as unknown as RegExpExecArray, "req", {
          label: "Requested item",
          category: "feature",
          reason: "Client named this as something wanted.",
          impact: "medium",
        });
      }
    }

    // 6. Concrete deadline / date (NOT vague words)
    if (dateMatch) {
      addressedDecisions.add("deadline");
      push(dateMatch, "date", {
        label: "Target timeline",
        category: "date",
        reason: "Concrete date or fixed duration stated.",
        impact: "high",
        decisionKey: "deadline",
      });
    }

    // 7. Explicit budget
    if (budgetMatch) {
      addressedDecisions.add("budget");
      push(budgetMatch, "budget", {
        label: "Budget stated",
        category: "constraint",
        reason: "Explicit budget figure provided by client.",
        impact: "medium",
        decisionKey: "budget",
      });
    }

    // 8. Explicit content ownership
    if (ownerMatch && ASSET_WORD.test(ownerMatch[0])) {
      addressedDecisions.add("content_owner");
      if (/\b(brand\s+guidelines|figma|screenshots)\b/i.test(ownerMatch[0])) {
        addressedDecisions.add("design_references");
      }
      push(ownerMatch, "owner", {
        label: "Client responsibility",
        category: "responsibility",
        reason: "Client explicitly accepted responsibility for providing assets/copy.",
        impact: "medium",
        decisionKey: "content_owner",
      });
    }

    // 9. Explicit design / Figma reference delivery
    const designOwnerMatch =
      /\b(?:our\s+designer|we)\s+will\s+(?:send|share|provide)\s+[^.,;\n]*(?:figma|designs?|screens?|wireframes?|brand\s+guidelines)[^.,;\n]*/i.exec(
        clause.text
      );
    if (designOwnerMatch) {
      addressedDecisions.add("design_references");
      push(designOwnerMatch, "design", {
        label: "Design handoff stated",
        category: "responsibility",
        reason: "Client stated who will provide design screens/references.",
        impact: "medium",
        decisionKey: "design_references",
      });
    }

    // 10. Explicit hosting / domain
    const hostingMatch = /\b(?:deploy(?:\s+to)?|host(?:ed|ing)?\s+on)\s+[^.,;\n]+/i.exec(
      clause.text
    );
    if (hostingMatch) {
      addressedDecisions.add("hosting_domain");
      push(hostingMatch, "host", {
        label: "Hosting & deployment",
        category: "responsibility",
        reason: "Hosting/domain setup explicitly stated.",
        impact: "medium",
        decisionKey: "hosting_domain",
      });
    }

    // 11. Explicit revisions
    if (revisionsMatch) {
      addressedDecisions.add("revisions");
      push(revisionsMatch, "rev", {
        label: "Revisions included",
        category: "constraint",
        reason: "Revision allowance explicitly stated.",
        impact: "medium",
        decisionKey: "revisions",
      });
    }

    // "… actually make it 5 weeks" after an earlier duration
    if (corrected && !dateMatch && active("deadline").length > 0) {
      const span = BARE_PERIOD.exec(clause.text);
      if (span) {
        push(span, "date", {
          label: "Target timeline",
          category: "date",
          reason: "Client corrected the earlier timeline.",
          impact: "high",
          decisionKey: "deadline",
        });
      }
    }

    // 12. "… sorry, 3000" — a bare number correcting the last budget
    if (corrected && !budgetMatch && !dateMatch && active("budget").length > 0) {
      const bare = BARE_AMOUNT.exec(stripNegationIdioms(clause.text));
      if (bare && (amountOrDateKey(bare[0]).length >= 3 || /[^\d०-९,.\s]/.test(bare[0]))) {
        push(bare, "budget", {
          label: "Budget stated",
          category: "constraint",
          reason: "Client corrected the earlier budget figure.",
          impact: "medium",
          decisionKey: "budget",
        });
      }
    }
  }

  return items;
}

function extractVagueItems(
  text: string,
  clauses: ClauseSpan[]
): Item[] {
  const items: Item[] = [];
  const seenSpans = new Set<string>();
  let counter = 1;

  for (const clause of clauses) {
    if (INJECTION.test(clause.text)) {
      continue;
    }

    for (const rule of VAGUE_RULES) {
      rule.pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.pattern.exec(clause.text)) !== null) {
        const start = clause.start + match.index;
        const end = start + match[0].length;
        const spanKey = `${start}:${end}`;
        if (seenSpans.has(spanKey)) continue;
        seenSpans.add(spanKey);

        const matchedQuote = text.slice(start, end);
        items.push({
          id: `rule-vague-${counter++}`,
          category: rule.category,
          text: `${rule.label}: "${matchedQuote}"`,
          status: "assumed",
          quote: matchedQuote,
          source: "request",
          start,
          end,
          reason: rule.reason(matchedQuote),
          question: rule.question(matchedQuote),
          impact: rule.impact,
        });
      }
    }
  }

  return items;
}

/**
 * Deterministic offline rule engine.
 * Works with zero API keys, flags vague terms, enforces negation/option safety,
 * and checks the 10 key decisions (skipping missing-decision spam in reply mode).
 */
export function runRuleEngine(
  sourceText: string,
  options?: {
    mode?: AnalyzeMode;
    fallbackReason?: string | null;
    messageId?: string;
    messageLabel?: string;
  }
): AnalyzeResponse {
  const mode = options?.mode ?? "request";
  const projectType = detectProjectType(sourceText);
  const clauses = extractClauseSpans(sourceText);
  const addressedDecisions = new Set<DecisionKey>();

  const explicitItems = extractExplicitItems(
    sourceText,
    clauses,
    addressedDecisions
  );
  const vagueItems = extractVagueItems(sourceText, clauses);

  const items: Item[] = [...explicitItems, ...vagueItems].map((item) => ({
    ...item,
    id: options?.messageId ? `${options.messageId}-${item.id}` : item.id,
    source: mode === "reply" ? "reply" : "request",
    messageId: options?.messageId,
    messageLabel: options?.messageLabel,
  }));

  if (mode === "request") {
    for (const def of REQUIRED_DECISIONS) {
      if (addressedDecisions.has(def.key)) continue;
      items.push({
        id: `rule-missing-${def.key}`,
        category: def.category,
        text: def.titleByType[projectType],
        status: "missing",
        quote: null,
        source: "request",
        start: null,
        end: null,
        reason: def.reason,
        question: def.questionByType[projectType],
        impact: def.impact,
        decisionKey: def.key,
      });
    }
  }

  const notice = languageNotice(sourceText);

  return {
    items,
    projectType,
    engine: "rules",
    fallbackReason: options?.fallbackReason ?? null,
    notice,
  };
}

export function runRuleEngineOnMessages(
  messages: ClientMessage[],
  options?: {
    mode?: AnalyzeMode;
    fallbackReason?: string | null;
  }
): AnalyzeResponse {
  const nonEmpty = messages.filter((m) => m.text.trim().length > 0);
  if (nonEmpty.length <= 1) {
    const single = nonEmpty[0];
    return runRuleEngine(single?.text ?? "", {
      ...options,
      messageId: single?.id,
      messageLabel: single
        ? `${single.label}${single.channel ? ` (${single.channel})` : ""}`
        : undefined,
    });
  }

  const mode = options?.mode ?? "request";
  const combinedText = nonEmpty.map((m) => m.text).join("\n");
  const projectType = detectProjectType(combinedText);
  const collected: Item[] = [];
  const addressed = new Set<DecisionKey>();

  for (const msg of nonEmpty) {
    const msgLabel = `${msg.label}${msg.channel ? ` (${msg.channel})` : ""}`;
    const res = runRuleEngine(msg.text, {
      mode: "reply", // extract per-message items first without duplicating missing decisions
      messageId: msg.id,
      messageLabel: msgLabel,
    });
    for (const item of res.items) {
      collected.push({
        ...item,
        source: mode === "reply" ? "reply" : "request",
      });
      if (item.decisionKey && item.status === "confirmed") {
        addressed.add(item.decisionKey);
      }
    }
  }

  if (mode === "request") {
    for (const def of REQUIRED_DECISIONS) {
      if (addressed.has(def.key)) continue;
      collected.push({
        id: `rule-missing-${def.key}`,
        category: def.category,
        text: def.titleByType[projectType],
        status: "missing",
        quote: null,
        source: "request",
        start: null,
        end: null,
        reason: def.reason,
        question: def.questionByType[projectType],
        impact: def.impact,
        decisionKey: def.key,
      });
    }
  }

  return {
    items: collected,
    projectType,
    engine: "rules",
    fallbackReason: options?.fallbackReason ?? null,
    notice: languageNotice(combinedText),
  };
}

export { REQUIRED_DECISIONS };
