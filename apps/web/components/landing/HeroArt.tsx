"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import type { CSSProperties } from "react";
import { useCalm } from "@/lib/useMedia";

const own: CSSProperties = { transformBox: "fill-box", transformOrigin: "center" };

/** A four-point sparkle centred on 0,0. */
const star = (s: number) => `M0 ${-s} Q0 0 ${s} 0 Q0 0 0 ${s} Q0 0 ${-s} 0 Q0 0 0 ${-s}Z`;

function Twinkle({ x, y, s, fill, delay = 0 }: { x: number; y: number; s: number; fill: string; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={star(s)} fill={fill} style={{ ...own, animation: `land-twinkle 3.2s ease-in-out ${delay}s infinite` }} />
    </g>
  );
}

/**
 * The hero picture: a client message, a highlighted vague word, a question to send back.
 * Pieces draw in once, then idle (float, spin, twinkle). The three depth layers follow the pointer a little.
 */
export function HeroArt({ px, py }: { px: MotionValue<number>; py: MotionValue<number> }) {
  const calm = useCalm();
  const backX = useTransform(px, [-1, 1], [-10, 10]);
  const backY = useTransform(py, [-1, 1], [-8, 8]);
  const midX = useTransform(px, [-1, 1], [-18, 18]);
  const midY = useTransform(py, [-1, 1], [-14, 14]);
  const frontX = useTransform(px, [-1, 1], [-30, 30]);
  const frontY = useTransform(py, [-1, 1], [-22, 22]);

  const pop = (delay: number) => (calm ? {} : { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring" as const, stiffness: 260, damping: 14, delay } });
  const bar = (delay: number) => (calm ? {} : { initial: { scaleX: 0 }, animate: { scaleX: 1 }, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const, delay } });

  return (
    <svg viewBox="0 0 680 640" role="img" aria-label="A client message with one vague word circled, and a short question ready to send back" className="h-auto w-full overflow-visible">
      {/* back layer: orbit and sun */}
      <motion.g style={{ x: backX, y: backY }}>
        <g style={{ ...own, animation: "land-spin 120s linear infinite" }}>
          <circle cx="340" cy="320" r="300" fill="none" stroke="var(--land-cream)" strokeOpacity="0.16" strokeWidth="3" strokeDasharray="1 10" strokeLinecap="round" />
        </g>
        <motion.circle
          cx="385"
          cy="300"
          r="205"
          fill="var(--land-orange)"
          style={own}
          initial={calm ? false : { scale: 0.4, opacity: 0 }}
          animate={calm ? undefined : { scale: [1, 1.035, 1], opacity: 1 }}
          transition={calm ? undefined : { scale: { duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.8 }, opacity: { duration: 0.6 } }}
        />
        <Twinkle x={130} y={95} s={24} fill="var(--land-yellow)" />
        <Twinkle x={52} y={430} s={15} fill="var(--land-cream)" delay={1.1} />
        <Twinkle x={655} y={245} s={15} fill="var(--land-mint)" delay={0.6} />
      </motion.g>

      {/* middle layer: the message */}
      <motion.g style={{ x: midX, y: midY }}>
        <motion.g
          initial={calm ? false : { y: 40, opacity: 0, rotate: -3 }}
          animate={calm ? undefined : { y: [0, -9, 0], opacity: 1, rotate: 0 }}
          transition={calm ? undefined : { y: { duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }, opacity: { duration: 0.6 }, rotate: { duration: 0.8 } }}
          style={own}
        >
          <g transform="rotate(-6 305 290)">
            <path d="M104 176h412a36 36 0 0 1 36 36v182a36 36 0 0 1-36 36H252l-96 70 18-70h-70a36 36 0 0 1-36-36V212a36 36 0 0 1 36-36z" fill="var(--land-shadow)" transform="translate(14 14)" />
            <path d="M104 160h412a36 36 0 0 1 36 36v182a36 36 0 0 1-36 36H252l-96 70 18-70h-70a36 36 0 0 1-36-36V196a36 36 0 0 1 36-36z" fill="var(--land-cream)" />
            {/* the message, as bars; two are tagged and one is circled */}
            {[
              { x: 130, y: 200, w: 130, c: "var(--land-grey)", d: 0.5 },
              { x: 278, y: 188, w: 120, c: "var(--land-mint)", d: 0.62 },
              { x: 122, y: 246, w: 62, c: "var(--land-grey)", d: 0.74 },
              { x: 196, y: 234, w: 190, c: "var(--land-mint)", d: 0.86 },
              { x: 402, y: 246, w: 64, c: "var(--land-grey)", d: 0.98 },
              { x: 132, y: 292, w: 116, c: "var(--land-grey)", d: 1.1 },
              { x: 262, y: 280, w: 108, c: "var(--land-salmon)", d: 1.22 },
              { x: 384, y: 290, w: 78, c: "var(--land-grey)", d: 1.34 },
              { x: 146, y: 338, w: 84, c: "var(--land-grey)", d: 1.46 },
              { x: 246, y: 330, w: 92, c: "var(--land-yellow)", d: 1.58 },
              { x: 152, y: 384, w: 300, c: "var(--land-grey)", d: 1.7 },
            ].map((b) => (
              <motion.rect key={`${b.x}-${b.y}`} x={b.x} y={b.y} width={b.w} height={22} rx={11} fill={b.c} style={{ ...own, transformOrigin: "left center" }} {...bar(b.d)} />
            ))}
            <motion.ellipse
              cx="292"
              cy="341"
              rx="62"
              ry="27"
              fill="none"
              stroke="var(--land-bg)"
              strokeWidth="4"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              transform="rotate(-8 292 341)"
              initial={calm ? false : { strokeDashoffset: 1 }}
              animate={calm ? undefined : { strokeDashoffset: 0 }}
              transition={{ duration: 0.9, ease: "easeInOut", delay: 2 }}
            />
          </g>
        </motion.g>
      </motion.g>

      {/* front layer: badges, question, quote card */}
      <motion.g style={{ x: frontX, y: frontY }}>
        <path d="M520 346c30 2 42 6 54 10" fill="none" stroke="var(--land-cream)" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" />

        <motion.g style={own} {...pop(2.1)}>
          <motion.g style={own} animate={calm ? undefined : { y: [0, -8, 0], rotate: [0, 6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
            <circle cx="612" cy="370" r="46" fill="var(--land-yellow)" />
            <text x="612" y="392" textAnchor="middle" fontSize="64" fontWeight="800" fill="var(--land-bg)" style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>?</text>
          </motion.g>
        </motion.g>

        <motion.g style={own} {...pop(1.9)}>
          <motion.g style={own} animate={calm ? undefined : { y: [0, 7, 0] }} transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}>
            <circle cx="560" cy="120" r="54" fill="var(--land-mint)" />
            <motion.path
              d="M534 122l18 18 32-36"
              fill="none"
              stroke="var(--land-bg)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={1}
              initial={calm ? false : { strokeDashoffset: 1 }}
              animate={calm ? undefined : { strokeDashoffset: 0 }}
              transition={{ duration: 0.5, delay: 2.3 }}
            />
          </motion.g>
        </motion.g>

        <g style={{ ...own, animation: "land-spin 18s linear infinite" }}>
          <circle cx="270" cy="548" r="42" fill="var(--land-bg)" stroke="var(--land-cream)" strokeWidth="4" strokeDasharray="9 9" />
        </g>
        <line x1="250" y1="548" x2="290" y2="548" stroke="var(--land-cream)" strokeWidth="8" strokeLinecap="round" />

        <motion.g
          initial={calm ? false : { y: 60, opacity: 0, rotate: 4 }}
          animate={calm ? undefined : { y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 120, damping: 16, delay: 2.4 }}
          style={own}
        >
          <g transform="rotate(-4 540 535)">
            <rect x="406" y="468" width="268" height="136" rx="26" fill="var(--land-card)" stroke="var(--land-cream)" strokeOpacity="0.22" strokeWidth="2" />
            <text x="426" y="506" fontSize="19" fontWeight="700" fill="var(--land-cream)" style={{ fontFamily: "var(--font-geist), sans-serif" }}>Hi Rohan! Two quick ones:</text>
            <circle cx="438" cy="538" r="12" fill="var(--land-orange)" />
            <text x="438" y="543" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--land-bg)">1</text>
            <text x="462" y="544" fontSize="19" fill="var(--land-cream)" style={{ fontFamily: "var(--font-geist), sans-serif" }}>How many pages?</text>
            <circle cx="438" cy="574" r="12" fill="var(--land-orange)" />
            <text x="438" y="579" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--land-bg)">2</text>
            <text x="462" y="580" fontSize="19" fill="var(--land-cream)" style={{ fontFamily: "var(--font-geist), sans-serif" }}>Live by when?</text>
            <motion.circle cx="672" cy="604" r="8" fill="var(--land-orange)" style={own} animate={calm ? undefined : { scale: [1, 1.5, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
          </g>
        </motion.g>

        <circle cx="352" cy="594" r="6" fill="var(--land-yellow)" style={{ animation: "land-bob 3.4s ease-in-out infinite" }} />
        <circle cx="565" cy="632" r="5" fill="var(--land-mint)" style={{ animation: "land-bob 4s ease-in-out 0.8s infinite" }} />
      </motion.g>
    </svg>
  );
}
