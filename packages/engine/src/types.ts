export type Role = "client" | "me" | "unknown";
export type SourceType = "whatsapp" | "email" | "plain" | "notes";
export type DateOrder = "DMY" | "MDY";

export interface Span {
  start: number;
  end: number;
}

export interface Message {
  id: string;
  speaker: string;
  role: Role;
  /** ISO local time "YYYY-MM-DDTHH:mm" when the source had one. */
  timestamp?: string;
  /** Always `original.slice(source.start, source.end)`: never altered. */
  text: string;
  source: Span;
}

export interface Dropped {
  /** Who said it, when known (chat noise lines), so a restored line keeps its speaker. */
  speaker?: string;
  timestamp?: string;
  text: string;
  reason: string;
  source: Span;
}

export interface CleanResult {
  sourceType: SourceType;
  messages: Message[];
  dropped: Dropped[];
  speakers: string[];
  dateOrder?: DateOrder;
  dateOrderGuessed?: boolean;
}

export type NodeState = "confirmed" | "unclear" | "missing" | "ruled_out";

export interface Evidence {
  quote: string;
  messageId: string;
  /** Offsets into the ORIGINAL pasted text. */
  start: number;
  end: number;
}

export type VagueCategory = "style" | "time" | "quantity" | "quality" | "reference";

export interface VagueHit {
  term: string;
  category: VagueCategory;
  start: number;
  end: number;
  fix: string;
}

export type ExactDate = { kind: "exact"; iso: string; text: string; start: number; end: number };
export type VagueDate = { kind: "vague"; text: string; start: number; end: number };
export type DateHit = ExactDate | VagueDate;

export interface AmountHit {
  min: number;
  max: number;
  currency: "INR" | "USD" | "EUR" | "GBP";
  qualifier?: "around" | "up_to" | "at_least";
  text: string;
  start: number;
  end: number;
}

export interface CountHit {
  n: number;
  unit: string;
  qualifier?: "up_to" | "at_least" | "around";
  text: string;
  start: number;
  end: number;
}

export interface Responsibility {
  who: "client" | "me";
  what: string;
  quote: string;
  messageId: string;
  start: number;
  end: number;
}
