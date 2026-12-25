import type { ClientMessage } from "./schema";

export interface SampleRequest {
  id: string;
  title: string;
  tag: string;
  summary: string;
  text: string;
  messages?: ClientMessage[];
}

export const SAMPLE_PROJECT_MESSAGES: ClientMessage[] = [
  {
    id: "msg-1",
    label: "Message 1",
    channel: "WhatsApp",
    text: `Hi! We need a modern, clean 5-page website for our neighborhood bakery (Home, Menu, Story, Catering, Contact form). No blog needed, maybe an online shop later. Please share a draft quickly!`,
  },
  {
    id: "msg-2",
    label: "Message 2",
    channel: "Email",
    text: `Following up: our target launch is launching by 15 June. Budget is $2,800 fixed with up to 2 rounds of revisions. We will provide all written copy and photos, and deploy to our existing Vercel account.`,
  },
];

/** One-click walkthrough for judges: full dates so the plan has something to schedule. */
export const JUDGE_DEMO_MESSAGES: ClientMessage[] = [
  {
    id: "msg-1",
    label: "Message 1",
    channel: "WhatsApp",
    text: `Hi! We need a modern website for our bakery. We need a contact form and a photo gallery. No blog needed, maybe an online shop later.`,
  },
  {
    id: "msg-2",
    label: "Message 2",
    channel: "Email",
    text: `Launch by 15 June 2027. Budget is $2,800 fixed with up to 2 rounds of revisions. We will provide all written copy and photos.`,
  },
];

export const JUDGE_DEMO_CHANGE =
  "Actually we need a blog now. Budget is $3,200 fixed. Make it 3 rounds of revisions.";

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "vague-bakery-site",
    title: "Vague website request",
    tag: "Website • High ambiguity",
    summary: "Short chat message with vague adjectives, negations, and missing dates.",
    text: `Hi! We need a modern, clean website for our neighborhood bakery ASAP. Just something simple and user-friendly with nice photos, a daily menu, etc. No blog needed, and maybe an online shop later. Please share something quickly so we can launch soon!`,
  },
  {
    id: "fitness-app-mvp",
    title: "Mobile app MVP",
    tag: "Non-website • App scope",
    summary: "Non-website request testing adapted decision labels, options, and partial ownership.",
    text: `Looking to build a fitness tracking mobile app for iOS and Android. Core features: daily step counter, workout timer, and simple progress charts. Maybe social sharing in phase 2, no smartwatch sync in v1. Need a working beta in 6 weeks; our designer will send Figma screens next Monday.`,
  },
  {
    id: "detailed-b2b-site",
    title: "Detailed B2B site",
    tag: "Website • Mostly scoped",
    summary: "Structured email with explicit pages, hosting, owner, revisions, and exclusions.",
    text: `We need a 5-page B2B SaaS marketing website (Home, Features, Pricing, About, Contact form) launching by 30 May. We will provide all written copy, screenshots, and brand guidelines. Deploy to our existing Vercel account and custom domain. Budget is $3,500 fixed with up to 2 rounds of revisions. No blog or CRM integration required.`,
  },
];

export const MULTILINGUAL_SAMPLES: SampleRequest[] = [
  {
    id: "hinglish-voice-note",
    title: "Hinglish voice note",
    tag: "Hinglish • Messy transcript",
    summary: "Run-on transcript with a refusal and a corrected budget.",
    text: `umm bhai hume website chahiye bakery ke liye contact form bhi chahiye aur haan blog mat banana budget 25000 rupaye hai sorry 30000 rupaye, launch 15 June 2027 tak, photos hum denge`,
  },
  {
    id: "hindi-request",
    title: "Hindi request",
    tag: "हिन्दी • Devanagari",
    summary: "Pages, a refusal, revisions and a budget in Hindi.",
    text: `हमें 5 पेज की वेबसाइट चाहिए। ब्लॉग नहीं चाहिए। दो बार बदलाव, बजट ₹40,000 है। लॉन्च 15 जून 2027 तक।`,
  },
  {
    id: "spanish-request",
    title: "Spanish request",
    tag: "Español",
    summary: "Booking feature, a later idea and a fixed budget.",
    text: `Hola, queremos reservas online y un formulario de contacto, pero sin pagos. Quizás una tienda online más adelante. Presupuesto 900 euros, 2 rondas de cambios, antes del 15 de junio de 2027.`,
  },
];
