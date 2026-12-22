import type { BoardItem } from "@/lib/projects";

/** The built-in library for the inspiration board. Drawn in code, so nothing is scraped or uploaded. */
export const LAYOUTS = [
  { id: "menu-first", name: "Menu first" },
  { id: "photo-split", name: "Photo split" },
  { id: "hero-centre", name: "Centred hero" },
  { id: "card-grid", name: "Card grid" },
  { id: "story", name: "Story scroll" },
  { id: "one-page", name: "One page" },
] as const;

export const PALETTES = [
  { id: "earthy", name: "Earthy palette", colors: ["#7A5C3E", "#C9A66B", "#E8DCC4", "#3E4A3D"] },
  { id: "cool", name: "Cool palette", colors: ["#1F3A5F", "#4F7CAC", "#C0D6DF", "#EAF2EF"] },
  { id: "bold", name: "Bold palette", colors: ["#FF5C2E", "#F3C94B", "#0D2A28", "#EEE8D6"] },
  { id: "pastel", name: "Soft pastel", colors: ["#F4C2C2", "#BFD8D2", "#FFF1C9", "#C8B6E2"] },
  { id: "mono", name: "Black and white", colors: ["#111111", "#555555", "#BBBBBB", "#F5F5F5"] },
  { id: "forest", name: "Forest", colors: ["#2F5233", "#6B8F71", "#C9DDB4", "#F4F1E1"] },
  { id: "sunset", name: "Sunset", colors: ["#E4572E", "#F3A712", "#A8C686", "#669BBC"] },
  { id: "ocean", name: "Ocean", colors: ["#0B3C5D", "#328CC1", "#D9B310", "#F2F2F2"] },
] as const;

export const itemName = (i: Pick<BoardItem, "kind" | "ref">) =>
  (i.kind === "layout" ? LAYOUTS.find((l) => l.id === i.ref)?.name : PALETTES.find((p) => p.id === i.ref)?.name) ?? i.ref;

/** "Client liked: Earthy palette, Menu first". Empty when nothing was liked yet. */
export function boardSummary(board: BoardItem[] | undefined): string {
  const liked = (board ?? []).filter((b) => b.reaction === "liked").map(itemName);
  return liked.length ? `Client liked: ${liked.join(", ")}` : "";
}

export function boardMessage(board: BoardItem[]): string {
  const letters = "ABCDEFGHIJKLMNOP";
  const rows = board.map((b, i) => `${letters[i]}) ${itemName(b)}`);
  return `Quick one on the look. Which of these feels right? Reply with the letters you like, and tell me if any feel wrong:\n\n${rows.join("\n")}`;
}
