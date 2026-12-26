/**
 * Finds requested things that are not in the fixed feature list, by their head
 * noun: "price list", "call button", "lista de precios", "सूची", "bill wala page".
 */
import { words } from "./lexicon";

export interface Requested {
  index: number;
  text: string;
}

/** Heads that are a deliverable or feature even without a describing word. */
const ALONE = words(
  [
    // English
    "landing\\s+page|one[\\s-]?pager|portfolio(?:\\s+(?:site|grid|page))?|cart|checkout|catalogue|catalog|time[\\s-]?tables?|FAQ(?:\\s+page)?|flyers?|banners?|brochures?|posters?|business\\s+cards?|visiting\\s+cards?|menu\\s+cards?|invitations?|icon\\s+set|calculator|(?:price|rate)\\s+list|testimonials|reviews|subscriptions?|reminders?|filters?|wishlist|invoices?|QR\\s+(?:code\\s+)?menu|Android|iOS",
    // Spanish
    "catálogo|folletos?|carteles?|tarjetas\\s+de\\s+(?:presentación|visita|regalo)|horarios|calculadora|simulador|carrito|testimonios|reseñas|suscripción|recordatorios?|facturas?|filtros?|invitaciones",
    // Hindi and Hinglish
    "catalogue|packages?|पैकेज|सूची|कैटलॉग|कैलेंडर|कैलकुलेटर|पर्चा|पर्चे|बैनर|विज़िटिंग\\s+कार्ड|निमंत्रण|नोटिस\\s+बोर्ड|एडमिशन\\s+(?:फॉर्म|फ़ॉर्म)|रिमाइंडर",
  ].join("|"),
  "giu"
);

/** Heads that need a describing word: "page" alone says nothing. */
const EN_HEAD = words(
  "pages?|buttons?|forms?|lists?|sections?|calendars?|checkers?|trackers?|tracking|profiles?|plans?|results?|maps?|locations?|galler(?:y|ies)|collections?|charts?|downloads?|receipts?|slots?|dashboards?|portals?|options?|cards?|reports?|bills?|designs?",
  "giu"
);
const ES_HEAD = words(
  "botón|lista|formulario|sección|página|calendario|mapa|ficha|fichas|filtro|verificación|inscripción|venta|reserva|pedidos?|seguimiento|galería|menú",
  "giu"
);
const HI_HEAD = words("पेज|बटन|फॉर्म|फ़ॉर्म|सेक्शन|विकल्प|बिल|रसीद|जानकारी|सुविधा", "giu");

/** What people should be able to do: "parents to log in", "customers pick dates", "que puedan reservar". */
const ABILITY_VERB =
  "pick|book|order|view|see|check|upload|download|report|track|pay|cancel|select|manage|add|log|sign|register|rate|filter|search|browse|reserve|message|chat|schedule|request|compare|choose";
const ABILITY = new RegExp(
  `(?<=(?<![\\p{L}])(?:customers|people|users|visitors|guests|patients|students|parents|members|tenants|clients)\\s+(?:(?:can|to|should\\s+be\\s+able\\s+to|to\\s+be\\s+able\\s+to)\\s+(?=[\\p{L}])|(?=(?:${ABILITY_VERB})(?![\\p{L}]))))[\\p{L}][^.;!?\\n]{2,110}?(?=[.;!?\\n]|$)|(?<=(?<![\\p{L}])que\\s+)(?:puedan?|podrán|compren|reserven|paguen|vean|suban)\\s+[\\p{L}][^,.;!?\\n]{2,60}?(?=\\s+y\\s|[,.;!?\\n]|$)|(?<=(?<![\\p{L}])(?:puedan?|podrán)\\s+)[\\p{L}][^,.;!?\\n]{2,60}?(?=\\s+y\\s|[,.;!?\\n]|$)`,
  "giu"
);

/** Words that end a description when reading leftwards from the head noun. */
const STOP = new Set(
  (
    "a an the and or but we i you our my your their its need needs want wants would like also just only simple clean please add show put with of for to in on at is are be it that this these those one some each every has have having make do can will so then " +
    "hai hain chahiye aur ek liye mein me par pe bhi ke ki ko bas jisme usme saath daal dena karo do " +
    "wo woh vo yeh ye haan bhai toh jo " +
    "una un el la los las " +
    "है हैं चाहिए और एक लिए में पर भी के की को बस जिसमें साथ हर सकें"
  ).split(" ")
);

const TOKEN = /[\p{L}\p{M}\p{N}'’-]+/gu;

function describedBefore(text: string, headIndex: number): number {
  const before = [...text.slice(0, headIndex).matchAll(TOKEN)];
  let start = headIndex;
  for (let i = before.length - 1; i >= 0 && before.length - i <= 3; i -= 1) {
    const token = before[i];
    const gap = text.slice(token.index + token[0].length, start);
    if (/[^\s-]/.test(gap) || STOP.has(token[0].toLowerCase())) break;
    start = token.index;
  }
  return start;
}

export function findRequested(text: string): Requested[] {
  const found: Requested[] = [];
  const add = (start: number, end: number) => {
    if (found.some((f) => start < f.index + f.text.length && f.index < end)) return;
    found.push({ index: start, text: text.slice(start, end) });
  };

  for (const match of text.matchAll(ABILITY)) add(match.index, match.index + match[0].length);
  for (const head of [...text.matchAll(EN_HEAD), ...text.matchAll(HI_HEAD)]) {
    const start = describedBefore(text, head.index);
    // "text for the law firm pages" points at pages; it does not ask for them.
    const referring = /\b(?:for|on|in)\s+(?:the|our|my)\s+$/i.test(text.slice(0, start));
    if (start < head.index && !referring) add(start, head.index + head[0].length);
  }
  // Spanish describes after the head: "lista de precios".
  for (const head of text.matchAll(ES_HEAD)) {
    const rest = text.slice(head.index + head[0].length);
    const tail = /^\s+(?:de(?:\s+(?:la|las|los))?|del|por|para)\s+[\p{L}]+/iu.exec(rest);
    if (tail) add(head.index, head.index + head[0].length + tail[0].length);
  }
  for (const match of text.matchAll(ALONE)) add(match.index, match.index + match[0].length);

  return found.sort((a, b) => a.index - b.index);
}
