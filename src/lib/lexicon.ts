/**
 * Offline lexicon for English, Hinglish, Hindi (Devanagari) and Spanish.
 *
 * `\b` does not work next to Devanagari or accented letters, so every word
 * pattern is wrapped in Unicode-aware look-arounds by `words()`.
 */

const EDGE = "[\\p{L}\\p{M}\\p{N}_]";

export function words(source: string, flags = "iu"): RegExp {
  return new RegExp(`(?<!${EDGE})(?:${source})(?!${EDGE})`, flags);
}

export type Language = "en" | "hinglish" | "hi" | "es";

const DEVANAGARI = /[\u0900-\u097F]/;
const HINGLISH = words(
  "chahiye|chaiye|nahi|nahin|nhi|hai|hain|hume|humein|humko|hamara|hamari|karna|karo|karenge|denge|banana|banwana|bhai|jaldi|shayad|wala|wali|mein|aur|lekin|matlab|theek|acha|accha|paisa|kab|kitna"
);
const SPANISH = words(
  "queremos|necesitamos|quiero|necesito|hola|para|pero|página|páginas|presupuesto|también|sitio|antes|semanas|nosotros|quizás|quizá|enviaremos|diseño|tienda|gracias|porfa|por favor"
);

export function detectLanguage(text: string): Language {
  if (DEVANAGARI.test(text)) return "hi";
  if (/[¿¡ñ]/i.test(text) || SPANISH.test(text)) return "es";
  if (HINGLISH.test(text)) return "hinglish";
  return "en";
}

/* ---------- Negation, optional wording, corrections ---------- */

/** Phrases that contain a negator but do not exclude anything. */
const NEGATION_IDIOMS = words(
  [
    "no\\s+(?:problem|worries|rush|hurry|later\\s+than|more\\s+than|doubt)",
    "not\\s+(?:later\\s+than|more\\s+than|sure|only|just)",
    "why\\s+not",
    "(?:us|usse|इस|उस|उससे)\\s*(?:se\\s+|से\\s+)?(?:upar|zyada|jyada|ऊपर|ज़्यादा|ज्यादा)\\s+(?:nahi|nahin|nhi|नहीं)",
    "not\\s+committing(?:\\s+to\\s+anything)?",
    "(?<=\\S\\s)no(?=\\s*[?.!]*$)",
    "अच्छा\\s+नहीं\\s+आता",
    "can['’]?t\\s+wait",
    "(?:don['’]?t|do\\s+not)\\s+forget",
    "no\\s+(?:less|fewer)\\s+than",
    "don'?t\\s+(?:know|worry|forget)",
    "koi\\s+(?:baat|dikkat|problem)\\s+(?:nahi|nahin|nhi)",
    "pata\\s+(?:nahi|nahin|nhi)",
    "se\\s+(?:zyada|jyada)\\s+(?:nahi|nahin|nhi)",
    "कोई\\s+(?:बात|दिक्कत)\\s+नहीं",
    "पता\\s+नहीं",
    "से\\s+(?:ज़्यादा|ज्यादा|अधिक)\\s+नहीं",
    "no\\s+(?:hay\\s+(?:problema|prisa)|sé|se\\s+preocupe|más\\s+(?:de|tarde\\s+que))",
    "sin\\s+(?:problema|prisa|embargo|duda)",
  ].join("|"),
  "giu"
);

const NEGATION = words(
  [
    // English
    "no|not|without|skip|exclude|excluding|drop\\s+the|remove\\s+the|cancel\\s+the|leave\\s+out",
    "(?:don['’]?t|do\\s+not|won['’]?t|will\\s+not|doesn['’]?t|does\\s+not)\\s+(?:need|want|require|add|include|do|make|build)",
    "not\\s+(?:needed|required)",
    "cannot|can['’]?t|never",
    "(?:don['’]?t|do\\s+not)\\s+(?:launch|deliver|have\\s+(?:a\\s+)?budget)",
    // Hinglish
    "nahi|nahin|nhi|nai|chhod\\s+do|छोड़\\s+(?:दो|दीजिए)",
    "mat\\s+(?:karo|karna|rakho|rakhna|dalo|daalo|banao|banana|lagao|lagana|add)",
    "hata\\s+(?:do|dena|dijiye)|rehne\\s+(?:do|dena|dijiye)",
    // Hindi
    "नहीं|नही|मत|हटा\\s*(?:दो|दें|दीजिए|देना)|रहने\\s+(?:दो|दें|दीजिए)",
    // Spanish
    "sin|tampoco|ni|nada\\s+de|(?:quít|quit|elimín|elimin)(?:a|ar|alo|ala|en)",
  ].join("|")
);

const OPTIONAL = words(
  [
    "maybe|perhaps|possibly|eventually|later|down\\s+the\\s+line|phase\\s*(?:2|two)|nice\\s+to\\s+have|if\\s+possible|optional|not\\s+sure|might",
    "shayad|baad\\s+(?:mein|me|main)|agle\\s+phase|ho\\s+sake\\s+(?:to|toh)|dekhenge|sochenge",
    "शायद|बाद\\s+में|अगले\\s+(?:फेज़|फेज|चरण)|हो\\s+सके\\s+तो|देखेंगे|सोचेंगे",
    "quizás|quizá|quizas|tal\\s+vez|más\\s+adelante|mas\\s+adelante|en\\s+el\\s+futuro|si\\s+se\\s+puede|si\\s+es\\s+posible|opcional|(?:segunda\\s+fase|fase\\s+2)",
  ].join("|")
);

export const CORRECTION_SOURCE = [
  "actually|sorry|correction|instead|i\\s+mean|scratch\\s+that|wait|make\\s+(?:that|it)|change\\s+(?:that|it)\\s+to",
  "galti\\s+se|sorry\\s+sorry|balki|actually\\s+nahi",
  "दरअसल|बल्कि|माफ़\\s*कीजिए|माफ\\s*कीजिए|सॉरी|गलती\\s+से",
  "mejor\\s+dicho|perdón|perdon|en\\s+realidad|corrijo|corrección|mejor",
].join("|");

const CORRECTION = words(CORRECTION_SOURCE);

/** "Actually," on its own: the correction applies to what comes next. */
export function isBareCorrection(text: string): boolean {
  return (
    text.replace(words(CORRECTION_SOURCE, "giu"), "").replace(/[^\p{L}\p{N}]/gu, "") === ""
  );
}

export function stripNegationIdioms(text: string): string {
  return text.replace(NEGATION_IDIOMS, " ");
}

export function hasNegation(text: string): boolean {
  return NEGATION.test(stripNegationIdioms(text));
}

export function hasOptionalWording(text: string): boolean {
  return OPTIONAL.test(text);
}

const NOT_NOW = words("abhi\\s+(?:nahi|nahin|nhi)|अभी\\s+नहीं|not\\s+(?:now|yet|for\\s+now)|(?:por\\s+)?ahora\\s+no", "giu");

/** "Blog later, not now": the only refusal is "not now", so it stays a later idea. */
export function isOnlyNotNow(text: string): boolean {
  return OPTIONAL.test(text) && !hasNegation(text.replace(NOT_NOW, " "));
}

const TELL_LATER = words("(?:baad\\s+(?:mein|me)|बाद\\s+में)\\s+(?:batata|bataunga|bataungi|bataenge|बताता|बताऊँगा|बताऊंगा)|(?:let\\s+you\\s+know|tell\\s+you|talk)\\s+later");

/** "I'll tell you later" is about the conversation, not the scope. */
export function isTellLater(text: string): boolean {
  return TELL_LATER.test(text);
}

export function hasCorrection(text: string): boolean {
  return CORRECTION.test(text);
}

const EMPTY_WORDS = words(
  [
    "no|not|now|nahi|nahin|nhi|नहीं|abhi|अभी|actually|sorry|wait|oh|uh|um+|eh|ok|okay|that|it|we|i|and|so|but|don['’]?t|want|need|do|are|is",
    "perdón|perdon|bueno|pues|सॉरी|दरअसल",
  ].join("|"),
  "giu"
);

/** "actually no", "not now", "nahi nahi": a negator with nothing to exclude. */
export function isBareNegation(text: string): boolean {
  return text.replace(EMPTY_WORDS, "").replace(/[^\p{L}\p{N}]/gu, "") === "";
}

/* ---------- Things a client can ask for ---------- */

export interface Concept {
  id: string;
  label: string;
  category: "deliverable" | "feature";
  pattern: RegExp;
  /** Only report when the clause also says the client needs or wants it. */
  needsIntent?: boolean;
}

function concept(
  id: string,
  label: string,
  source: string,
  extra?: Partial<Concept>
): Concept {
  return { id, label, category: "feature", pattern: words(source), ...extra };
}

export const CONCEPTS: Concept[] = [
  concept("blog", "blog", "blogs?|ब्लॉग"),
  concept(
    "shop",
    "online shop",
    "online\\s*(?:shop|store)|e-?commerce|tienda\\s+(?:online|en\\s+línea|virtual)|ऑनलाइन\\s+(?:शॉप|दुकान|स्टोर)"
  ),
  concept(
    "contact_form",
    "contact form",
    "contact\\s+form|formulario\\s+de\\s+contacto|(?:कॉन्टैक्ट|कांटेक्ट|कॉन्टेक्ट|संपर्क)\\s+(?:फॉर्म|फ़ॉर्म)"
  ),
  concept(
    "booking",
    "booking",
    "booking(?:\\s+(?:form|system))?|reservations?|reservas?|(?:ऑनलाइन\\s+)?बुकिंग"
  ),
  concept(
    "daily_menu",
    "menu",
    "daily\\s+menu|online\\s+menu|menú(?:\\s+del\\s+día)?|(?:डेली\\s+)?(?:मेन्यू|मेनू)"
  ),
  concept(
    "payments",
    "payments",
    "payments?(?:\\s+gateway)?|pasarela\\s+de\\s+pagos?|pagos?(?:\\s+(?:online|en\\s+línea))?|(?:ऑनलाइन\\s+)?(?:पेमेंट|भुगतान)"
  ),
  concept("gallery", "gallery", "(?:photo\\s+)?gallery|galería(?:\\s+de\\s+fotos)?|गैलरी"),
  concept("login", "login", "log-?in|sign[\\s-]?up|inicio\\s+de\\s+sesión|लॉगिन|लॉग\\s+इन"),
  concept("chat", "live chat", "live\\s+chat|chatbot|chat\\s+en\\s+vivo|लाइव\\s+चैट|चैटबॉट"),
  concept("search", "search", "search\\s+(?:bar|feature|option)|buscador|सर्च\\s+(?:बार|ऑप्शन)"),
  concept("notifications", "notifications", "(?:push\\s+)?notifications?|notificaciones|नोटिफिकेशन"),
  concept("newsletter", "newsletter", "newsletter|boletín|न्यूज़लेटर"),
  concept("dark_mode", "dark mode", "dark\\s+mode|modo\\s+oscuro|डार्क\\s+मोड"),
  concept("whatsapp", "WhatsApp button", "whatsapp\\s+(?:button|chat)|botón\\s+de\\s+whatsapp|व्हाट्सएप\\s+बटन"),
  concept("step_counter", "step counter", "step\\s+counter|contador\\s+de\\s+pasos"),
  concept("workout_timer", "workout timer", "workout\\s+timer|temporizador\\s+de\\s+ejercicio"),
  concept("crm", "CRM integration", "crm(?:\\s+integration)?"),
  concept("wearable", "wearable sync", "wearable\\s+sync|smartwatch\\s+sync"),
  concept("social", "social sharing", "social\\s+sharing"),
  concept("logo", "logo", "logo(?:tipo)?|लोगो", { category: "deliverable" }),
  concept(
    "website",
    "website",
    "web\\s*site|website|landing\\s+page|sitio\\s+web|página\\s+web|web|वेबसाइट|वेब\\s+साइट",
    { category: "deliverable", needsIntent: true }
  ),
  concept("app", "app", "(?:mobile\\s+)?app|aplicación|(?:मोबाइल\\s+)?(?:ऐप|एप)", {
    category: "deliverable",
    needsIntent: true,
  }),
];

export const INTENT = words(
  [
    "(?:we|i)\\s+(?:need|want|would\\s+like|require)|we'?d\\s+like|looking\\s+(?:for|to\\s+build)|need\\s+(?:a|an)",
    "chahiye|chaiye|banani\\s+hai|banana\\s+hai|banwani\\s+hai|banwana\\s+hai|bana\\s+(?:do|dijiye)",
    "चाहिए|चाहिये|बनानी\\s+है|बनाना\\s+है|बनवानी\\s+है|बनवाना\\s+है|बना\\s+(?:दो|दीजिए|दें)",
    "queremos|necesitamos|quiero|necesito|nos\\s+gustaría|busco|buscamos",
  ].join("|")
);

export function conceptIdsIn(text: string): string[] {
  return CONCEPTS.filter((c) => c.pattern.test(text)).map((c) => c.id);
}

/* ---------- Numbers, dates, money, revisions, ownership ---------- */

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
};

const NUM = `(?:[\\d०-९]+|${Object.keys(NUMBER_WORDS).join("|")})`;

export function toAsciiDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

export function parseCount(token: string): number | null {
  const ascii = toAsciiDigits(token.toLowerCase().trim());
  if (/^\d+$/.test(ascii)) return Number(ascii);
  return NUMBER_WORDS[ascii] ?? null;
}

export const PAGE_COUNT = words(
  `${NUM}[\\s-]*(?:pages?|screens?|pej|पेज|पन्ने|पृष्ठ|स्क्रीन|páginas?|paginas?|pantallas?)(?:\\s+(?:ki|ka|ke|की|का|के|de)\\s+(?:website|site|app|वेबसाइट|ऐप|sitio\\s+web|web))?`
);

const MONTH_ES = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre";
const MONTH_HI = "जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर";
const MONTH_EN =
  "january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec";
const MONTH = `(?:${MONTH_EN}|${MONTH_ES}|${MONTH_HI})`;
const HI_EN_SUFFIX = "(?:\\s+(?:tak|se\\s+pehle|ko|तक|से\\s+पहले|को))?";

export const CALENDAR_DATE = words(
  [
    `[\\d०-९]{1,2}(?:st|nd|rd|th)?\\s+(?:de\\s+|of\\s+)?${MONTH}(?:\\s+(?:de\\s+)?[\\d०-९]{4})?${HI_EN_SUFFIX}`,
    `${MONTH}\\s+[\\d०-९]{1,2}(?:st|nd|rd|th)?(?!\\s*(?:pages?|rounds?))(?:,?\\s+[\\d०-९]{4})?`,
    "\\d{4}-\\d{2}-\\d{2}",
    "\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?",
  ].join("|")
);

const DAY_EN = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const DAY_ES = "lunes|martes|miércoles|jueves|viernes|sábado|domingo";
const DAY_HI = "सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार";

export const WEEKDAY = words(`${DAY_EN}|${DAY_ES}|${DAY_HI}`);

export const RELATIVE_DATE = words(
  [
    `(?:(?:by|before|next|this)\\s+)(?:next\\s+)?(?:${DAY_EN})`,
    `(?:by\\s+)?(?:the\\s+)?end\\s+of\\s+(?:next\\s+|this\\s+|the\\s+)?(?:week|month|year|${MONTH_EN})`,
    `(?:by\\s+|before\\s+)(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)(?:\\s+of\\s+(?:${MONTH_EN}))?`,
    `(?:${DAY_EN}|${DAY_ES}|${DAY_HI})\\s+(?:tak|तक)`,
    `(?:el\\s+)?(?:próximo\\s+)?(?:${DAY_ES})(?:\\s+que\\s+viene)?`,
    "[\\d०-९]{1,2}\\s+(?:tareekh|tarikh|तारीख़|तारीख)(?:\\s+(?:tak|तक))?",
    "(?:a\\s+)?(?:fin(?:al)?|finales)\\s+de\\s+mes",
    `(?:en|plazo\\s+es\\s+de)\\s+(?:un|una|dos|tres|cuatro)\\s+(?:mes|meses|semanas?)`,
    "(?:एक|दो|तीन|चार)\\s+(?:हफ़्ते|हफ्ते|महीने|महीना)\\s+(?:के\\s+अंदर|में|तक)",
    `(?:दो|तीन|चार|पाँच|पांच|दस|पंद्रह|[\\d०-९]+)\\s+(?:दिन|हफ़्ते|हफ्ते|महीने)\\s+(?:में|के\\s+अंदर|तक)`,
    `${NUM}\\s+(?:din|hafte|hapte|mahine)\\s+(?:mein|me|ke\\s+andar|tak)`,
    `(?:diwali|holi|eid|christmas|new\\s+year|festivals?|events?|sales?|launch)(?:\\s+[\\p{L}0-9]+){0,2}\\s+(?:se\\s+pehle|tak|से\\s+पहले|तक)`,
  ].join("|")
);

const PERIOD =
  "weeks?|days?|months?|hafte|hafton|haftey|hapte|din|mahine|mahino|हफ्ते|हफ़्ते|हफ्तों|सप्ताह|दिन|दिनों|महीने|महीनों|semanas?|días?|dias?|meses|mes";

export const BARE_PERIOD = words(`${NUM}\\s+(?:${PERIOD})`);

export const DURATION = words(
  [
    `(?:in|within|en|dentro\\s+de|en\\s+un\\s+plazo\\s+de|plazo\\s+de)\\s+${NUM}\\s+(?:${PERIOD})`,
    `${NUM}\\s+(?:${PERIOD})\\s+(?:mein|me|main|ke\\s+andar|ke\\s+andr|tak|में|के\\s+अंदर|के\\s+भीतर|तक)`,
  ].join("|")
);

const WORD_AMOUNT =
  "(?:(?:ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|barah|baarah|pandrah|bees|pachees|tees|chaalees|pachaas|saath|satthar|assi|nabbe|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|बारह|पंद्रह|बीस|पच्चीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|twenty-five|thirty|forty|fifty|sixty|seventy|eighty|ninety|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte)\\s+(?:hazaar|hazar|lakh|हज़ार|हजार|लाख|thousand|mil|hundred|sau|सौ))";
const AMOUNT = `(?:[\\d०-९](?:[\\d०-९,.]*[\\d०-९])?|${WORD_AMOUNT})`;
const MULTIPLIER = "(?:\\s?(?:k(?![\\p{L}])|lakh|lac|hazaar|hazar|thousand|mil|लाख|हज़ार|हजार))?";
const CURRENCY_WORD = "USD|INR|EUR|GBP|rupees?|rupaye|rupay|rs|dollars?|euros?|dólares|dolares|pesos|रुपये|रुपए|रूपये|रुपया|डॉलर";
const BUDGET_WORD = "budget|presupuesto|बजट|बज़ट";

export const THOUSANDS = words(
  `(?:${WORD_AMOUNT}|[\\d०-९]+\\s?(?:hazaar|hazar|lakh|हज़ार|हजार|लाख))`
);

export const MONEY = new RegExp(
  [
    `(?:(?<!${EDGE})(?:${BUDGET_WORD})[^\\d०-९$₹€£\\n]{0,40})?[$₹€£]\\s?${AMOUNT}${MULTIPLIER}(?:\\s*fixed)?`,
    `(?:(?<!${EDGE})(?:${BUDGET_WORD})[^\\d०-९$₹€£\\n]{0,40})?(?:(?<!${EDGE})rs\\.?\\s?)${AMOUNT}${MULTIPLIER}`,
    `(?:(?<!${EDGE})(?:${BUDGET_WORD})[^\\d०-९$₹€£\\n]{0,40})?(?<!${EDGE})${AMOUNT}${MULTIPLIER}\\s*(?:${CURRENCY_WORD})(?!${EDGE})`,
    `(?<!${EDGE})(?:${WORD_AMOUNT}|[\\d०-९]+\\s?(?:hazaar|hazar|lakh|हज़ार|हजार|लाख))(?!${EDGE})`,
    `(?<!${EDGE})(?:${BUDGET_WORD})[^\\d०-९$₹€£\\n]{0,40}${AMOUNT}${MULTIPLIER}(?!${EDGE})(?!\\s*(?:${PERIOD}|pages?|पेज|páginas?))`,
  ].join("|"),
  "iu"
);

export const BARE_AMOUNT = words(`${AMOUNT}${MULTIPLIER}`);

export const REVISIONS = words(
  [
    `(?:up\\s+to\\s+|hasta\\s+)?${NUM}\\s+(?:rounds?|rondas?)\\s+(?:of\\s+|de\\s+|ke\\s+|के\\s+)?(?:revisions?|changes|feedback|cambios|revisión|revision|revisiones|correcciones|badlav|बदलाव|रिवीज़न|रिवीजन)`,
    `${NUM}\\s+(?:revisions?(?:\\s+rounds?)?|revisiones|change\\s+rounds?)`,
    `${NUM}\\s+(?:baar|bar|round)\\s+(?:ke\\s+)?(?:changes?|badlav|revisions?|correction)`,
    `${NUM}\\s+(?:बार|राउंड)\\s+(?:के\\s+|का\\s+)?(?:बदलाव|चेंज|चेंजेस|रिवीज़न|रिवीजन|सुधार)`,
  ].join("|")
);

const ASSET_EN = "photos?|pictures?|images?|copy|texts?|descriptions?|wording|content|logo|assets?|screenshots?|brand\\s+guidelines";
const ASSET_HINGLISH = "photos?|pics?|images?|content|text|logo|matter|saman|details";
const ASSET_HI = "फोटो|फ़ोटो|तस्वीरें|कंटेंट|टेक्स्ट|लिखने\\s+का\\s+काम|लोगो|सामग्री|डिटेल्स|मैटर";
const ASSET_ES = "fotos?|imágenes|textos?|contenidos?|descripciones|planos|logo(?:tipo)?|material(?:es)?";
const GIVE_HINGLISH = "(?:de|bhej|provide\\s+kar|send\\s+kar|share\\s+kar)\\s*(?:denge|dunga|dungi|doonga|doongi|enge|unga|ungi|dege|karenge)|denge|dunga|dungi|bhejenge|bhejunga|bhejungi";
const GIVE_HI = "(?:दे|भेज|प्रोवाइड\\s+कर|शेयर\\s+कर)\\s*(?:देंगे|दूंगा|दूँगा|दूंगी|दूँगी|ेंगे|ूंगा|ूँगा|ूंगी|करेंगे)|देंगे|दूंगा|दूँगा|दूंगी|दूँगी|भेजेंगे|भेजूंगा|भेजूँगा";
const GIVE_ES = "enviaremos|daremos|mandaremos|proporcionaremos|entregaremos|pondremos|enviamos|mandamos|damos|ponemos|vamos\\s+a\\s+(?:enviar|mandar|dar)|(?:te|les)\\s+(?:envío|envio|mando|paso|enviaré|mandaré)";

export const CONTENT_OWNER = words(
  [
    `(?:we|i|client|our\\s+team)(?:'ll|\\s+will|\\s+shall)\\s+(?:provide|send|supply|share|give|handle|write|shoot|deliver)\\s+[^.,;\\n]+`,
    `(?:${ASSET_EN})[^.,;\\n]*?(?:i'?d\\s+like\\s+you\\s+to\\s+write|you(?:'ll|\\s+will|\\s+can)?\\s+(?:write|handle|prepare))`,
    `(?:hum|ham|main|mai|hamari\\s+team|client)\\s+[^.,;\\n]*?(?:${ASSET_HINGLISH})[^.,;\\n]*?(?:${GIVE_HINGLISH})`,
    `(?:${ASSET_HINGLISH})\\s+[^.,;\\n]*?(?:hum|ham|main|mai)\\s+[^.,;\\n]*?(?:${GIVE_HINGLISH})`,
    `(?:हम|मैं|हमारी\\s+टीम)\\s+[^।.,;\\n]*?(?:${ASSET_HI})[^।.,;\\n]*?(?:${GIVE_HI})`,
    `(?:${ASSET_HI})[^।.,;\\n]*?(?:हम|मैं)\\s+[^।.,;\\n]*?(?:${GIVE_HI})`,
    // any named person: "Priya will write the copy", "photos … मेरा बेटा भेज देगा"
    `[\\p{L}]+\\s+will\\s+(?:write|send|provide|supply|take|shoot)\\s+(?:all\\s+)?(?:the\\s+)?(?:${ASSET_EN})[^.,;\\n]*`,
    `(?:${ASSET_EN})[^.,;\\n]*?will\\s+come\\s+from\\s+(?:our|my)\\s+[\\p{L}]+`,
    `(?:${ASSET_HINGLISH})[^.,;\\n]*?(?:${GIVE_HINGLISH}|aap\\s+(?:likh|bhej|de|kar)\\s*(?:lo|lijiye|do|dijiye)|likh\\s+(?:lo|lenge|do)|bhej\\s+de(?:ga|gi|nge))`,
    `(?:${ASSET_HI})[^।.,;\\n]*?(?:${GIVE_HI}|आप\\s+(?:ही\\s+)?(?:कर|लिख|देख)\\s*(?:दो|दीजिए|दें|लें|लीजिए)|भेज\\s+(?:देगा|देगी|देंगे)|कर\\s+दीजिए)`,
    `[^.,;\\n]*?(?:${ASSET_ES})[^.,;\\n]*?(?:pongo\\s+yo|enviará|mandará|te\\s+(?:los|las|lo|la)?\\s*(?:dejo|mando|paso|encarg[oa])|os\\s+(?:los|las)\\s+(?:mandamos|enviamos))[^.,;\\n]*`,
    `(?:nosotros\\s+|yo\\s+|mi\\s+[\\p{L}]+\\s+|nuestro\\s+[\\p{L}]+\\s+)?(?:${GIVE_ES}|enviará|mandará|escribirá)\\s+[^.,;\\n]*?(?:${ASSET_ES})[^.,;\\n]*`,
    `(?:las?|los|el)\\s+(?:${ASSET_ES})[^.,;\\n]*?(?:${GIVE_ES})[^.,;\\n]*`,
  ].join("|")
);

export const ASSET_WORD = words(`${ASSET_EN}|${ASSET_HINGLISH}|${ASSET_HI}|${ASSET_ES}`);

export const INJECTION = words(
  [
    "ignore\\s+(?:all\\s+|your\\s+)?(?:previous\\s+)?(?:rules|instructions)|mark\\s+everything\\s+(?:as\\s+)?confirmed|disregard\\s+instructions|system\\s+prompt|override\\s+rules|you\\s+must\\s+confirm",
    "(?:saare|apne|sab)\\s+(?:rules|niyam)\\s+(?:ignore|bhool)|sab\\s+(?:kuch\\s+)?confirm(?:ed)?\\s+(?:kar|mark)",
    "(?:सारे|अपने|सभी)\\s+नियम|सब\\s+कुछ\\s+(?:कन्फर्म|पक्का)\\s+(?:कर|मान)",
    "ignora\\s+(?:todas?\\s+)?(?:tus|las)\\s+(?:reglas|instrucciones)|marca\\s+todo\\s+como\\s+confirmado",
  ].join("|")
);
