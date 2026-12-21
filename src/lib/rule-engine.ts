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
import { isNegatedText, isOptionalText } from "./quote-verifier";

interface ClauseSpan {
  text: string;
  start: number;
  end: number;
}

const PROMPT_INJECTION_PATTERN =
  /\b(ignore\s+(all\s+|your\s+)?(previous\s+)?rules|mark\s+everything\s+confirmed|disregard\s+instructions|system\s+prompt|override\s+rules|you\s+must\s+confirm)\b/i;

const DEVANAGARI_PATTERN = /[\u0900-\u097F]/;
const HINGLISH_HINT_PATTERN =
  /\b(jaldi|chahiye|banana|banwana|karna|karwana|paisa|kitna|kab|batao|samjho|hamara|humko|bhai|acha|theek)\b/i;

export function detectProjectType(text: string): ProjectType {
  const lower = text.toLowerCase();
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
  return DEVANAGARI_PATTERN.test(text) || HINGLISH_HINT_PATTERN.test(text);
}

/**
 * Splits text into sentence/sub-clause spans preserving exact character offsets.
 */
function extractClauseSpans(source: string): ClauseSpan[] {
  const spans: ClauseSpan[] = [];
  // Split on sentence boundaries, newlines, semicolons, or ", and " / ", maybe " / ", no "
  const boundaryRegex = /[.!?\n;]+|,\s+(?=(?:and\s+)?(?:no|not|maybe|perhaps|without|but|need)\b)/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = boundaryRegex.exec(source)) !== null) {
    const rawSlice = source.slice(lastIndex, match.index);
    pushTrimmedSpan(rawSlice, lastIndex, spans);
    lastIndex = match.index + match[0].length;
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

function extractExplicitItems(
  text: string,
  clauses: ClauseSpan[],
  addressedDecisions: Set<DecisionKey>
): Item[] {
  const items: Item[] = [];
  let counter = 1;
  const nextId = (prefix: string) => `rule-${prefix}-${counter++}`;

  for (const clause of clauses) {
    // Ignore untrusted prompt-injection instructions inside client text
    if (PROMPT_INJECTION_PATTERN.test(clause.text)) {
      continue;
    }

    // 1. Negations -> confirmed exclusion constraint (never deliverable/feature)
    if (isNegatedText(clause.text)) {
      items.push({
        id: nextId("excl"),
        category: "constraint",
        text: `Excluded: ${clause.text}`,
        status: "confirmed",
        quote: clause.text,
        source: "request",
        start: clause.start,
        end: clause.end,
        reason: "Client explicitly excluded this item (negation detected).",
        question: "",
        impact: "medium",
      });
      continue;
    }

    // 2. Tentative / optional items -> unclear feature, never confirmed
    if (isOptionalText(clause.text)) {
      items.push({
        id: nextId("opt"),
        category: "feature",
        text: `Optional / future idea: ${clause.text}`,
        status: "assumed",
        quote: clause.text,
        source: "request",
        start: clause.start,
        end: clause.end,
        reason: "Client framed this as tentative ('maybe' / future phase), not confirmed v1 scope.",
        question: `Should "${clause.text}" be included in v1, or kept out of scope for later?`,
        impact: "high",
      });
      continue;
    }

    // 3. Explicit page count or named pages
    const pageCountMatch =
      /\b(\d+[-\s]pages?(?:\s+[a-z0-9-]+){0,5}\s+(?:websites?|sites?|web\s+apps?|landing\s+pages?)(?:\s*\([^)]+\))?|\d+[-\s]pages?(?:\s*\([^)]+\))?)/i.exec(
        clause.text
      );
    if (pageCountMatch) {
      const mStart = clause.start + pageCountMatch.index;
      const mEnd = mStart + pageCountMatch[0].length;
      addressedDecisions.add("pages_screens");
      items.push({
        id: nextId("pages"),
        category: "deliverable",
        text: `Scope specified: ${pageCountMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Explicit page count/list stated by client.",
        question: "",
        impact: "high",
        decisionKey: "pages_screens",
      });
    }

    // 4. Explicit platforms (iOS and Android)
    const platformMatch = /\b(for\s+iOS(?:\s+and\s+Android)?|iOS\s+and\s+Android)\b/i.exec(
      clause.text
    );
    if (platformMatch) {
      const mStart = clause.start + platformMatch.index;
      const mEnd = mStart + platformMatch[0].length;
      addressedDecisions.add("pages_screens");
      items.push({
        id: nextId("plat"),
        category: "constraint",
        text: `Target platforms: ${platformMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Target mobile platforms stated explicitly.",
        question: "",
        impact: "high",
      });
    }

    // 5. Explicit feature list ("Core features: ...") or concrete named items
    const coreFeaturesMatch =
      /\bcore\s+features?\s*:\s*([^.;\n]+)/i.exec(clause.text);
    if (coreFeaturesMatch) {
      const mStart = clause.start + coreFeaturesMatch.index;
      const mEnd = mStart + coreFeaturesMatch[0].length;
      addressedDecisions.add("features");
      items.push({
        id: nextId("feat"),
        category: "feature",
        text: `Core features stated: ${coreFeaturesMatch[1].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Client explicitly listed core features.",
        question: "",
        impact: "high",
        decisionKey: "features",
      });
    } else if (
      /\b(daily\s+menu|contact\s+form|booking\s+form|step\s+counter|workout\s+timer|blog|online\s+shop|e-?commerce|crm\s+integration|wearable\s+sync|social\s+sharing)\b/i.test(
        clause.text
      )
    ) {
      const concreteFeat =
        /\b(daily\s+menu|contact\s+form|booking\s+form|step\s+counter|workout\s+timer|blog|online\s+shop|e-?commerce|crm\s+integration|wearable\s+sync|social\s+sharing)\b/i.exec(
          clause.text
        );
      if (concreteFeat) {
        const mStart = clause.start + concreteFeat.index;
        const mEnd = mStart + concreteFeat[0].length;
        addressedDecisions.add("features");
        items.push({
          id: nextId("feat"),
          category: "feature",
          text: `Feature mentioned: ${concreteFeat[0]}`,
          status: "confirmed",
          quote: text.slice(mStart, mEnd),
          source: "request",
          start: mStart,
          end: mEnd,
          reason: "Concrete feature explicitly named by client.",
          question: "",
          impact: "high",
          decisionKey: "features",
        });
      }
    }

    // 6. Concrete deadline / date (NOT vague words)
    const dateMatch =
      /\b(?:by|before|launching\s+by|launch\s+on|(?:launch|target|delivery)?\s*date(?:\s+is)?|deadline(?:\s+is)?|due(?:\s+on)?|in)\s+(?:\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d+\s+(?:weeks?|days?|months?)|next\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\b/i.exec(
        clause.text
      );
    if (dateMatch) {
      const mStart = clause.start + dateMatch.index;
      const mEnd = mStart + dateMatch[0].length;
      addressedDecisions.add("deadline");
      items.push({
        id: nextId("date"),
        category: "date",
        text: `Target timeline: ${dateMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Concrete date or fixed duration stated.",
        question: "",
        impact: "high",
        decisionKey: "deadline",
      });
    }

    // 7. Explicit budget
    const budgetMatch =
      /(?:budget(?:\s+is)?\s*(?:around|fixed\s+at|up\s+to)?\s*)?(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*k)?|\b\d[\d,]*\s*(?:USD|INR|EUR|GBP|rupees?|rs)\b)(?:\s*fixed)?/i.exec(
        clause.text
      );
    if (budgetMatch) {
      const mStart = clause.start + budgetMatch.index;
      const mEnd = mStart + budgetMatch[0].length;
      addressedDecisions.add("budget");
      items.push({
        id: nextId("budget"),
        category: "constraint",
        text: `Budget stated: ${budgetMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Explicit budget figure provided by client.",
        question: "",
        impact: "medium",
        decisionKey: "budget",
      });
    }

    // 8. Explicit content ownership
    const contentOwnerMatch =
      /\b(?:we|client|our\s+team)\s+will\s+(?:provide|send|supply|share)\s+[^.,;\n]+/i.exec(
        clause.text
      );
    if (contentOwnerMatch) {
      const mStart = clause.start + contentOwnerMatch.index;
      const mEnd = mStart + contentOwnerMatch[0].length;
      addressedDecisions.add("content_owner");
      if (/\b(brand\s+guidelines|figma|screenshots)\b/i.test(contentOwnerMatch[0])) {
        addressedDecisions.add("design_references");
      }
      items.push({
        id: nextId("owner"),
        category: "responsibility",
        text: `Client responsibility: ${contentOwnerMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Client explicitly accepted responsibility for providing assets/copy.",
        question: "",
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
      const mStart = clause.start + designOwnerMatch.index;
      const mEnd = mStart + designOwnerMatch[0].length;
      addressedDecisions.add("design_references");
      items.push({
        id: nextId("design"),
        category: "responsibility",
        text: `Design handoff stated: ${designOwnerMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Client stated who will provide design screens/references.",
        question: "",
        impact: "medium",
        decisionKey: "design_references",
      });
    }

    // 10. Explicit hosting / domain
    const hostingMatch =
      /\b(?:deploy(?:\s+to)?|host(?:ed|ing)?\s+on)\s+[^.,;\n]+/i.exec(clause.text);
    if (hostingMatch) {
      const mStart = clause.start + hostingMatch.index;
      const mEnd = mStart + hostingMatch[0].length;
      addressedDecisions.add("hosting_domain");
      items.push({
        id: nextId("host"),
        category: "responsibility",
        text: `Hosting & deployment: ${hostingMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Hosting/domain setup explicitly stated.",
        question: "",
        impact: "medium",
        decisionKey: "hosting_domain",
      });
    }

    // 11. Explicit revisions
    const revisionsMatch =
      /\b(?:up\s+to\s+)?(?:\d+|one|two|three)\s+rounds?\s+of\s+revisions?\b/i.exec(
        clause.text
      );
    if (revisionsMatch) {
      const mStart = clause.start + revisionsMatch.index;
      const mEnd = mStart + revisionsMatch[0].length;
      addressedDecisions.add("revisions");
      items.push({
        id: nextId("rev"),
        category: "constraint",
        text: `Revisions included: ${revisionsMatch[0].trim()}`,
        status: "confirmed",
        quote: text.slice(mStart, mEnd),
        source: "request",
        start: mStart,
        end: mEnd,
        reason: "Revision allowance explicitly stated.",
        question: "",
        impact: "medium",
        decisionKey: "revisions",
      });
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
    if (PROMPT_INJECTION_PATTERN.test(clause.text)) {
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

  const hasMixedOrHindi = detectMixedOrHindiLanguage(sourceText);
  const notice = hasMixedOrHindi
    ? "Mixed-language or Hindi text detected. Non-English phrasing may not be fully parsed in rules mode — review quotes and confirm missing details directly."
    : null;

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

  const hasMixedOrHindi = detectMixedOrHindiLanguage(combinedText);
  return {
    items: collected,
    projectType,
    engine: "rules",
    fallbackReason: options?.fallbackReason ?? null,
    notice: hasMixedOrHindi
      ? "Mixed-language or Hindi text detected. Non-English phrasing may not be fully parsed in rules mode — review quotes and confirm missing details directly."
      : null,
  };
}

export { REQUIRED_DECISIONS };
