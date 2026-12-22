export interface Line {
  text: string;
  start: number; // offset of first char in the original
  end: number; // offset after last char (excludes the line break)
}

/** Split into lines keeping exact offsets into the original string. */
export function splitLines(s: string): Line[] {
  const out: Line[] = [];
  let pos = 0;
  while (pos <= s.length) {
    let nl = s.indexOf("\n", pos);
    if (nl === -1) nl = s.length;
    let end = nl;
    if (end > pos && s[end - 1] === "\r") end -= 1;
    out.push({ text: s.slice(pos, end), start: pos, end });
    if (nl >= s.length) break;
    pos = nl + 1;
  }
  return out;
}
