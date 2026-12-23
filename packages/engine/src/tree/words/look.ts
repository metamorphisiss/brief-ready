/** Look and feel, and the logo. */
import { mentions } from "./context";
import { whole, type Words } from "./types";

export const COLOURS = [
  "red", "blue", "navy", "green", "yellow", "orange", "purple", "pink", "black", "white", "grey", "gray", "brown", "beige", "cream", "gold", "silver", "teal", "maroon",
  "turquoise", "lavender", "peach", "mint", "olive", "burgundy", "coral", "ivory", "charcoal", "pastel", "earthy", "neon", "monochrome",
];

const STYLE_WORDS = [
  "modern", "clean", "minimal", "minimalist", "colourful", "colorful", "bold", "premium", "elegant", "classy", "aesthetic", "attractive", "beautiful", "pretty", "playful", "professional",
  "classic", "traditional", "royal", "luxurious", "luxury", "rustic", "vintage", "futuristic", "artistic", "creative", "unique", "decent", "sober", "sleek", "trendy", "fresh",
  "natural", "calm", "calming", "cosy", "cozy", "comforting", "homely", "warm", "friendly", "soft", "eye catching", "eye-catching", "dark mode",
];

const LOOK_CUE = mentions(/\b(?:colou?rs?|shades?|tones?|theme|palette|design|looks?|web ?site|site|page|background|accents?|style|vibe|feel|logo|paint|interiors?|make it|keep it|want it|like it|prefer|favou?rite colou?r|use)\b/i);

export const LOOK: Words = {
  loose: [{ words: COLOURS.join("|"), when: (s) => LOOK_CUE(s) || s.trim().split(/\s+/).length <= 4 }],
  words: [...STYLE_WORDS, ...COLOURS, "colours", "colors", "colour", "color", "shades", "tones", "palette", "theme", "style", "look and feel", "vibe", "font", "fonts", "reference", "inspiration"],
  patterns: [
    "looks?\\s+(?:like|and feel|more|very)",
    whole("[a-z]+[- ]inspired"),
    whole("inspired\\s+by"),
    whole("(?:simple|sober)\\s+(?:and\\s+[a-z]+|design|look)"),
    whole("keep\\s+it\\s+(?:simple|light|dark|minimal)"),
    whole("rang\\s+(?:halke|gehre|halka|gehra)"),
    whole("(?:halke|gehre)\\s+rang"),
  ],
};

/** A clear answer about the look: a colour, a font, a link, a reference or an attached example. */
export const LOOK_ANSWER = new RegExp(
  `#[0-9a-f]{3,8}\\b|\\b(?:${COLOURS.join("|")})\\b|\\b(?:dark|light|neutral|warm|cool|bright|muted|soft)\\s+(?:[a-z]+\\s+)?(?:colou?rs?|shades?|tones?|theme|palette)\\b|https?://|www\\.|\\b[a-z0-9-]+\\.(?:com|in|co|io|org|net)/?\\S*|\\b(?:attached|attachment|attaching|moodboard|mood board|brand guidelines|brand kit|style guide|figma|canva|pdf)\\b|\\b(?:font|fonts|typeface|serif|sans|helvetica|arial|poppins|inter|roboto|playfair)\\b|\\b(?:examples?|references?)\\s+(?:below|attached|here|are|:)|\\bas (?:in|shown|per) (?:the )?(?:attached|link|reference)`,
  "i",
);

export const LOGO: Words = { words: ["logo", "brand guidelines", "brand kit", "brand colours", "brand colors", "branding"] };
