/*
 * The three privacy pictures. Motion is plain CSS (see "privacy art" in globals.css), so it keeps running without
 * JavaScript timers, and with reduced motion each picture rests on its finished state.
 */

const mono = { fontFamily: "var(--font-geist-mono), monospace" } as const;
const sans = { fontFamily: "var(--font-geist), sans-serif" } as const;

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 360 170" role="img" aria-label={label} className="mb-6 block w-full rounded-btn bg-land-bg">
      {children}
    </svg>
  );
}

/** A scanner passes over a name and a number; they come out as tokens and the lock closes. */
export function MaskArt() {
  return (
    <Frame label="A name and a phone number being replaced by tokens">
      {[
        { y: 30, raw: "Rohan Mehta", token: "[PERSON_1]", w: 132 },
        { y: 98, raw: "98200 12345", token: "[PHONE_1]", w: 122 },
      ].map((r) => (
        <g key={r.token}>
          <rect x="22" y={r.y} width="220" height="42" rx="10" fill="var(--land-card-2)" />
          <text className="pa-raw" x="40" y={r.y + 27} fontSize="18" fill="var(--land-cream)" style={mono}>{r.raw}</text>
          <g className="pa-token">
            <rect x="32" y={r.y + 7} width={r.w} height="28" rx="7" fill="var(--land-mint)" />
            <text x={32 + r.w / 2} y={r.y + 27} textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--land-bg)" style={mono}>{r.token}</text>
          </g>
        </g>
      ))}
      <rect className="pa-scan" x="14" y="16" width="5" height="138" rx="2.5" fill="var(--land-orange)" />
      {/* lock: the shackle drops shut once everything is masked */}
      <g transform="translate(268 52)">
        <path className="pa-shackle" d="M17 34V20a19 19 0 0 1 38 0v14" fill="none" stroke="var(--land-cream)" strokeWidth="8" strokeLinecap="round" />
        <rect x="4" y="32" width="64" height="50" rx="12" fill="var(--land-orange)" />
        <circle cx="36" cy="52" r="7" fill="var(--land-bg)" />
        <rect x="33" y="54" width="6" height="14" rx="3" fill="var(--land-bg)" />
      </g>
    </Frame>
  );
}

/** A lens reads the original: a real quote gets a tick, an invented one gets a cross. */
export function QuoteArt() {
  return (
    <Frame label="Each quote being checked against the original text">
      <rect x="22" y="18" width="208" height="134" rx="12" fill="var(--land-card-2)" />
      {[
        [38, 38, 160],
        [38, 64, 60],
        [38, 90, 176],
        [38, 116, 130],
      ].map(([x, y, w]) => (
        <rect key={y} x={x} y={y} width={w} height="11" rx="5.5" fill="var(--land-grey)" opacity="0.55" />
      ))}
      <rect className="pa-hit" x="108" y="62" width="100" height="15" rx="6" fill="var(--land-yellow)" />

      <g className="pa-lens">
        <circle cx="0" cy="0" r="24" fill="rgba(238,232,214,0.14)" stroke="var(--land-cream)" strokeWidth="6" />
        <path d="M18 18l18 18" stroke="var(--land-cream)" strokeWidth="9" strokeLinecap="round" />
      </g>

      <g className="pa-yes">
        <circle cx="300" cy="55" r="29" fill="var(--land-mint)" />
        <path d="M287 55l10 10 18-20" fill="none" stroke="var(--land-bg)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="300" y="101" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--land-mint)" style={sans}>in the text</text>
      </g>
      <g className="pa-no">
        <circle cx="300" cy="130" r="20" fill="var(--land-orange)" />
        <path d="M292 122l16 16M308 122l-16 16" stroke="var(--land-bg)" strokeWidth="6" strokeLinecap="round" />
      </g>
    </Frame>
  );
}

/** The AI switch goes off; the line from rules to result carries on. */
export function NoAiArt() {
  return (
    <Frame label="AI switched off while the rules keep running">
      <g>
        <text x="22" y="47" fontSize="17" fontWeight="700" fill="var(--land-cream)" style={sans}>AI</text>
        <rect className="pa-track" x="54" y="26" width="66" height="32" rx="16" fill="var(--land-card-2)" />
        <circle className="pa-knob" cx="70" cy="42" r="12" fill="var(--land-cream)" />
        <path className="pa-spark" d="M160 20q0 22 22 22-22 0-22 22 0-22-22-22 22 0 22-22Z" fill="var(--land-yellow)" />
      </g>

      <path className="pa-flow" d="M40 118H320" stroke="var(--land-mint)" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 14" />
      <circle className="pa-dot" cx="0" cy="118" r="8" fill="var(--land-orange)" />
      {[
        { x: 66, label: "rules" },
        { x: 178, label: "quote check" },
      ].map((n) => (
        <g key={n.label}>
          <rect x={n.x - 48} y="96" width="96" height="44" rx="12" fill="var(--land-card-2)" stroke="var(--land-mint)" strokeWidth="2" />
          <text x={n.x} y="123" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--land-cream)" style={sans}>{n.label}</text>
        </g>
      ))}
      <g className="pa-done">
        <circle cx="304" cy="118" r="24" fill="var(--land-mint)" />
        <path d="M293 118l8 8 15-17" fill="none" stroke="var(--land-bg)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </Frame>
  );
}
