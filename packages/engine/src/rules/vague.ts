import type { VagueCategory, VagueHit } from "../types";

interface Entry {
  term: string;
  category: VagueCategory;
  /** One-click question that replaces the vague word with a choice. */
  fix: string;
  pattern?: string;
}

export const VAGUE_LEXICON: Entry[] = [
  { term: "modern", category: "style", fix: "Modern like: A) minimal and white, B) bold and colourful, C) show me examples?" },
  { term: "clean", category: "style", fix: "Clean like: A) lots of white space, B) few colours, C) show me a site you like?" },
  { term: "aesthetic", category: "style", fix: "Aesthetic like: A) soft and minimal, B) dark and moody, C) show me a site you like?" },
  { term: "classy", category: "style", fix: "Classy like: A) dark with gold, B) white and simple, C) show me a site you like?" },
  { term: "nice", category: "quality", fix: "Which site do you think looks nice? Send one or two links." },
  { term: "simple", category: "style", fix: "Simple means: A) one page, B) few pages, C) few options per page?" },
  { term: "professional", category: "style", fix: "Professional like: A) corporate and formal, B) friendly and warm, C) show me examples?" },
  { term: "user-friendly", category: "quality", pattern: "user[- ]friendly", fix: "Who will use it, and what must they be able to do in under a minute?" },
  { term: "responsive", category: "quality", fix: "Must it work on phones, tablets and desktop, or phones only?" },
  { term: "fast", category: "quality", fix: "Fast to load, or fast to build? What is the target?" },
  { term: "soon", category: "time", fix: "Live by when? Please give me a date." },
  { term: "asap", category: "time", pattern: "asap|a\\.s\\.a\\.p\\.?|as soon as possible", fix: "ASAP means a date: by when should it be live?" },
  { term: "urgent", category: "time", fix: "What is the real deadline date?" },
  { term: "flexible", category: "time", fix: "How flexible: is there a limit you cannot go beyond, a date or an amount?" },
  { term: "a few", category: "quantity", fix: "How many: 1 / 2–5 / 6+ / not sure?" },
  { term: "some", category: "quantity", pattern: "some(?! of)", fix: "How many: 1 / 2–5 / 6+ / not sure?" },
  { term: "several", category: "quantity", fix: "How many: 1 / 2–5 / 6+ / not sure?" },
  { term: "etc", category: "quantity", pattern: "etc\\.?|and so on|and stuff", fix: "What else is in the list? Please name everything you need." },
  { term: "like [brand]", category: "reference", pattern: "(?:something )?like (?:apple|airbnb|amazon|stripe|google|nike|uber|netflix|tesla)\\b", fix: "What exactly do you like about that site: layout, colours, animations?" },
  { term: "something like", category: "reference", pattern: "something like", fix: "Can you send an example link so I can see what you mean?" },
  { term: "minimal", category: "style", pattern: "minimal(?:ist|istic)?", fix: "Minimal like: A) white and black, B) soft colours, C) show me examples?" },
  { term: "natural", category: "style", fix: "Natural like: A) earthy greens and browns, B) soft and light, C) show me a site you like?" },
  { term: "calm", category: "style", pattern: "calm(?:ing)?", fix: "Calm like: A) soft pastel colours, B) lots of white space, C) show me a site you like?" },
  { term: "premium", category: "style", pattern: "premium|luxur(?:y|ious)|high[- ]end", fix: "Premium like: A) dark and elegant, B) light and airy, C) show me examples?" },
  { term: "good", category: "quality", fix: "What would 'good' look like here? One example is enough." },
  { term: "better", category: "quality", fix: "Better than what? What should change?" },
  { term: "easy", category: "quality", fix: "Easy for whom, and to do what?" },
  { term: "pop", category: "style", pattern: "pop(?:s)?\\b|catchy|eye[- ]catching|stand out|wow", fix: "Which colours or style should stand out? Any example?" },
  { term: "trendy", category: "style", pattern: "trendy|fresh|sleek|cool|slick|stylish|elegant", fix: "Which site feels 'fresh' to you? Send a link." },
];

/**
 * Roman-script Hindi mixed into English ("Hinglish"), as clients type on WhatsApp. Same idea as the English list:
 * a word that sounds like an answer but is not one, and the question that turns it into a choice.
 */
export const HINGLISH_LEXICON: Entry[] = [
  { term: "jaldi", category: "time", pattern: "jaldi(?: se jaldi)?", fix: "Jaldi means a date: kab tak live chahiye? (by when should it be live?)" },
  { term: "thoda", category: "quantity", pattern: "thod(?:a|i)(?: sa| si| zyada)?", fix: "Thoda kitna? How many: 1 / 2–5 / 6+ / not sure?" },
  { term: "kuch", category: "quantity", pattern: "kuch (?:pages?|features?|options?|sections?)", fix: "Kitne? How many: 1 / 2–5 / 6+ / not sure?" },
  { term: "zyada", category: "quantity", fix: "Zyada kitna? Please give a number or a range." },
  { term: "simple sa", category: "style", pattern: "simple s(?:a|i)", fix: "Simple sa: A) one page, B) few pages, C) show me a site you like?" },
  { term: "badhiya", category: "quality", pattern: "badhiya|badiya|mast|jhakaas|zabardast", fix: "Badhiya kaisa? Send a link to a site that feels badhiya to you." },
  { term: "accha", category: "quality", pattern: "ac(?:c)?h(?:a|i)(?! se)", fix: "Accha kaisa? What would 'accha' look like here? One example is enough." },
  { term: "sundar", category: "style", pattern: "sundar|khoobsurat", fix: "Sundar kaisa: A) minimal and white, B) bold and colourful, C) show me examples?" },
  { term: "jaisa", category: "reference", pattern: "(?:iske|uske|isi|usi) jais(?:a|i)|jaisa (?:hi|bhi)", fix: "Kiske jaisa? Send a link so I can see what you mean." },
];

const compiled = [...VAGUE_LEXICON, ...HINGLISH_LEXICON].map((e) => ({
  e,
  re: new RegExp(`(?<![\\p{L}\\p{N}-])(?:${e.pattern ?? e.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![\\p{L}\\p{N}-])`, "giu"),
}));

export function findVague(text: string): VagueHit[] {
  const hits: VagueHit[] = [];
  for (const { e, re } of compiled) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      hits.push({ term: e.term, category: e.category, start: m.index, end: m.index + m[0].length, fix: e.fix });
      if (m[0].length === 0) re.lastIndex += 1;
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  // Keep the longest of any overlapping hits.
  const out: VagueHit[] = [];
  for (const h of hits) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue;
    out.push(h);
  }
  return out;
}
