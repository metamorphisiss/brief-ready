"use client";

import Link from "next/link";
import { motion, useMotionValue, useSpring } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import ClickSpark from "@/components/reactbits/ClickSpark";
import CountUp from "@/components/reactbits/CountUp";
import Magnet from "@/components/reactbits/Magnet";
import TextLoop from "@/components/reactbits/TextLoop";
import { LogoMark } from "@/components/Logo";
import { cn } from "@/lib/cn";
import { useCalm } from "@/lib/useMedia";
import { HeroArt } from "./HeroArt";
import { MaskArt, NoAiArt, QuoteArt } from "./PrivacyArt";

// every section heading on the page uses these two, so a size change applies to all of them
const SECTION_LABEL = "mono-label !text-[clamp(1.125rem,1.6vw,1.875rem)] !text-land-orange";
const SECTION_TITLE = "mt-4 font-display text-[clamp(2.125rem,4.6vw,5.5rem)] leading-[0.98] font-extrabold tracking-[-0.04em] text-land-cream";

const btnPrimary = "inline-flex min-h-14 items-center justify-center rounded-btn bg-land-orange px-7 text-[1.125rem] font-bold text-land-bg transition-[filter,transform] hover:brightness-110 active:scale-[0.98]";
const btnGhost = "inline-flex min-h-14 items-center justify-center rounded-btn border border-land-line px-7 text-[1.125rem] font-bold text-land-cream transition-colors hover:border-land-cream hover:bg-land-cream/10";

/** Gentle rise on scroll while always staying visible (never stuck at opacity 0). */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const calm = useCalm();
  if (calm) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ y: 20 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

function Letters({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const calm = useCalm();
  return (
    <span className={className} aria-label={text}>
      {[...text].map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block"
          initial={calm ? false : { y: 90, opacity: 0, rotate: 6 }}
          animate={calm ? undefined : { y: 0, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 180, damping: 15, delay: delay + i * 0.06 }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

function Hero() {
  const calm = useCalm();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const px = useSpring(rx, { stiffness: 60, damping: 18 });
  const py = useSpring(ry, { stiffness: 60, damping: 18 });

  return (
    <section
      className="relative mx-auto grid w-full items-center gap-10 page-x pt-8 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-[min(4rem,4svh)]"
      onPointerMove={(e) => {
        if (calm) return;
        const r = e.currentTarget.getBoundingClientRect();
        rx.set(((e.clientX - r.left) / r.width) * 2 - 1);
        ry.set(((e.clientY - r.top) / r.height) * 2 - 1);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      <div>
        <motion.span
          className="mono-label inline-block rounded-full border border-land-mint/50 px-4 py-2 !text-land-mint"
          initial={calm ? false : { opacity: 0, x: -20 }}
          animate={calm ? undefined : { opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          Never let an assumption pass as a requirement
        </motion.span>
        <h1 className="mt-[min(1.75rem,3svh)] font-display text-[clamp(5rem,min(13vw,21svh),17.5rem)] leading-[0.84] font-extrabold tracking-[-0.05em]">
          <Letters text="Brief" className="block text-land-cream" />
          <Letters text="Ready" className="block text-land-orange" delay={0.35} />
        </h1>
        <motion.p
          className="mt-[min(2.25rem,3.5svh)] max-w-[30em] text-[clamp(1.25rem,1.45vw,1.75rem)] leading-relaxed text-land-mute"
          initial={calm ? false : { opacity: 0, y: 20 }}
          animate={calm ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1 }}
        >
          Paste what your client sent. See what was confirmed, what&apos;s unclear and what&apos;s missing, with their exact words as proof.
        </motion.p>
        <motion.div
          className="mt-[min(2.5rem,3.5svh)] flex flex-wrap gap-4"
          initial={calm ? false : { opacity: 0, y: 20 }}
          animate={calm ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.2 }}
        >
          <Magnet magnetStrength={4} padding={60}>
            <Link href="/new" className={btnPrimary}>Start a project →</Link>
          </Magnet>
          <Magnet magnetStrength={4} padding={60}>
            <a href="#how" className={btnGhost}>See how it works</a>
          </Magnet>
        </motion.div>
      </div>
      <div className="mx-auto w-full max-w-[min(100%,calc((100svh-11.875rem)*1.06))] lg:mr-0">
        <HeroArt px={px} py={py} />
      </div>
    </section>
  );
}

/* ---------- the four steps ---------- */

const STEPS = [
  { n: "01", title: "Paste the message", body: "An email thread, a WhatsApp chat, your own notes. Noise is filtered and personal details are hidden." },
  { n: "02", title: "See the proof", body: "Click a card and the client's exact words light up in the original." },
  { n: "03", title: "Ask the client", body: "Short questions, by topic, ready for WhatsApp, Slack or email." },
  { n: "04", title: "Track changes", body: "See what the client said before, and when it changed." },
];

function Steps() {
  return (
    <section id="features" className="page-x w-full scroll-mt-24 pb-20">
      <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.n}>
            <Reveal delay={i * 0.1} className="flex h-full flex-col border-t border-land-line pt-5">
              <span className="font-mono text-[0.875rem] font-medium tracking-[0.08em] text-land-orange">{step.n}</span>
              <h3 className="mt-4 font-display text-[clamp(1.625rem,1.9vw,2.25rem)] leading-tight font-bold tracking-[-0.03em] text-land-cream">{step.title}</h3>
              <p className="mt-3 text-[1.0625rem] leading-relaxed text-land-mute">{step.body}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- vague words, on a looping ribbon (React Bits TextLoop) ---------- */

// kept short so the whole list fits once around the wave without being squeezed
const VAGUE = "ASAP? ✦ modern? ✦ soon? ✦ a few pages? ✦ clean look? ✦ flexible budget? ✦ simple?";

function Marquee() {
  return (
    <section aria-label="Vague words BriefReady turns into questions" className="pb-10">
      <p className="page-x mono-label text-center !text-[clamp(1rem,1.35vw,1.625rem)] leading-snug !text-land-cream">Vague words we turn into questions</p>
      {/* the component's drawing is taller than its wave, so trim the empty top and bottom */}
      <div className="overflow-hidden">
        <TextLoop
          className="my-[-15%]"
          text={VAGUE}
          shape="wave"
          curviness={34}
          speed={90}
          fontSize={31}
          ribbonWidth={62}
          ribbonColor="#ff5c2e"
          color="#0d2a28"
          pauseOnHover
        />
      </div>
    </section>
  );
}

/* ---------- the five questions, worked example ---------- */

const CHECKS = [
  { q: "Did the client mention it?", a: "“pay online”", ok: true },
  { q: "Did they rule it out?", a: "no negation found", ok: true },
  { q: "Is the quote in the original text?", a: "exact text match", ok: true },
  { q: "Is it a specific answer?", a: "no method named", ok: false },
] as const;

function Worked() {
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const replay = run > 0 && !calm;
  const step = 0.7;

  return (
    <section id="how" className="mx-auto grid w-full scroll-mt-24 items-center gap-12 page-x py-24 lg:grid-cols-[0.9fr_1.1fr]">
      <Reveal>
        <p className={SECTION_LABEL}>How a point gets its label</p>
        <h2 className={SECTION_TITLE}>
          The five checks
        </h2>
        <p className="mt-6 max-w-lg text-xl leading-relaxed text-land-mute">
          Code asks them in order, the same way every time. The AI can suggest a quote, but it never decides a label.
        </p>
      </Reveal>

      <Reveal delay={0.1}>
        <div ref={box} key={run} className="rounded-panel border border-land-line bg-land-card p-6 md:p-8">
          <p className="mono-label !text-land-mute">Client wrote</p>
          <p className="mt-2 font-display text-[1.625rem] leading-snug font-bold tracking-tight text-land-cream md:text-[1.875rem]">
            “We&apos;d like customers to <mark className="rounded bg-land-yellow/90 px-1.5 text-land-bg">pay online</mark>.”
          </p>
          <ul className="mt-6 divide-y divide-land-line border-y border-land-line">
            {CHECKS.map((c, i) => (
              <motion.li
                key={c.q}
                className="flex items-center gap-4 py-3.5"
                initial={replay ? { opacity: 0, x: -16 } : false}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, delay: replay ? 0.3 + i * step : 0 }}
              >
                <motion.span
                  className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[1rem] font-extrabold", c.ok ? "bg-land-mint text-land-bg" : "bg-land-orange text-land-bg")}
                  initial={replay ? { scale: 0 } : false}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 14, delay: replay ? 0.5 + i * step : 0 }}
                >
                  {c.ok ? "✓" : "✗"}
                </motion.span>
                <span className="flex-1 text-[1.125rem] text-land-cream">{c.q}</span>
                <span className="text-right text-[1rem] text-land-mute">{c.a}</span>
              </motion.li>
            ))}
            <li className="flex items-center gap-4 py-3.5 text-land-mute/60">
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-land-line text-[0.875rem]">–</span>
              <span className="flex-1 text-[1.125rem]">Is the parent decision settled?</span>
              <span className="text-[1rem]">not reached</span>
            </li>
          </ul>
          <motion.div
            className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3"
            initial={replay ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: replay ? 0.5 + CHECKS.length * step : 0 }}
          >
            <span className="rounded-md bg-land-yellow px-3 py-1.5 text-[1rem] font-extrabold text-land-bg">Unclear</span>
            <span className="text-[1.125rem] text-land-cream">Asked: “Which payment methods: UPI, cards or both?”</span>
          </motion.div>
          <button type="button" onClick={() => setRun((r) => r + 1)} className="mt-5 min-h-11 text-[0.9375rem] font-semibold text-land-mint underline decoration-land-mint/40 underline-offset-4 hover:decoration-land-mint">
            Replay
          </button>
        </div>
      </Reveal>
    </section>
  );
}

/* ---------- readiness, n of 8 ---------- */

function Readiness() {
  const [answered, setAnswered] = useState(false);
  const settled = answered ? 4 : 3;
  return (
    <section className="mx-auto w-full page-x pb-24">
      <Reveal className="grid items-center gap-10 rounded-panel bg-land-card p-8 md:p-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className={SECTION_LABEL}>Readiness</p>
          <h2 className={SECTION_TITLE}>The 8 things a quote needs</h2>
          <p className="mt-5 max-w-md text-xl leading-relaxed text-land-mute">Counted by code, not by AI. A reply moves only the row it answers.</p>
        </div>
        <div>
          <div className="flex items-end gap-3">
            <span className="font-display text-[clamp(5.5rem,10vw,8.75rem)] leading-[0.8] font-extrabold tracking-[-0.05em] text-land-cream">
              <CountUp key={settled} to={settled} from={settled === 3 ? 0 : 3} duration={0.8} trigger="view" />
            </span>
            <span className="pb-2 text-2xl text-land-mute">of 8 settled</span>
          </div>
          <div className="mt-6 flex gap-2" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <motion.span key={i} className="h-3 flex-1 rounded-full" animate={{ backgroundColor: i < settled ? "#8fe3b7" : "rgba(238,232,214,0.18)" }} transition={{ duration: 0.4, delay: i === 3 ? 0.35 : 0 }} />
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-card border border-land-line p-4">
            <span className="text-[1.125rem] text-land-cream">Budget: ₹30–50k</span>
            <motion.span key={String(answered)} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn("rounded-md px-3 py-1 text-[0.9375rem] font-extrabold text-land-bg", answered ? "bg-land-mint" : "bg-land-yellow")}>
              {answered ? "Confirmed" : "Unclear"}
            </motion.span>
            <button type="button" onClick={() => setAnswered((a) => !a)} className="ml-auto min-h-11 rounded-btn border border-land-line px-4 text-[1rem] font-bold text-land-cream hover:border-land-cream">
              {answered ? "Undo the reply" : "Paste the client's reply"}
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ---------- privacy ---------- */

const TRUST = [
  { t: "Personal details hidden", d: "Names, phones and emails become tokens like [PERSON_1] in your browser, before anything else reads the text." },
  { t: "Code sets the labels", d: "The AI can suggest a quote. If it is not in the original text, the point is not confirmed." },
  { t: "Works without AI", d: "If the AI is down, or you turn it off, the rules and checks still run." },
];

const TRUST_ART = [MaskArt, QuoteArt, NoAiArt];

function Privacy() {
  return (
    <section id="privacy" className="mx-auto w-full scroll-mt-24 page-x">
      <Reveal>
        <p className={SECTION_LABEL}>Privacy</p>
        <h2 className={cn(SECTION_TITLE, "md:whitespace-nowrap")}>What the AI can and can&apos;t do</h2>
      </Reveal>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {TRUST.map((x, i) => {
          const Art = TRUST_ART[i];
          return (
          <Reveal key={x.t} delay={i * 0.1}>
            <motion.div whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} className="h-full rounded-card border border-land-line bg-land-card p-7">
              <Art />
              <span className="font-mono text-[0.875rem] text-land-orange">0{i + 1}</span>
              <h3 className="mt-3 font-display text-[1.625rem] font-bold tracking-tight text-land-cream">{x.t}</h3>
              <p className="mt-3 text-[1.0625rem] leading-relaxed text-land-mute">{x.d}</p>
            </motion.div>
          </Reveal>
          );
        })}
      </div>
      <Reveal delay={0.2}>
        <p className="mt-8 text-[clamp(1.125rem,1.5vw,1.5rem)] leading-relaxed text-land-mute min-[1750px]:text-[0.95vw] min-[1750px]:whitespace-nowrap">
          Your projects are saved to your account, private from other users. A shared link also keeps its questions and answers for 14 days. Nothing is ever sent to a client without you pressing the button.
        </p>
      </Reveal>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto w-full page-x pb-24">
      <Reveal className="relative overflow-hidden rounded-panel bg-land-orange p-10 text-land-bg md:p-16">
        <span aria-hidden className="absolute -top-24 -right-16 size-72 rounded-full bg-land-yellow/70" />
        <span aria-hidden className="absolute -right-6 -bottom-28 size-64 rounded-full bg-land-mint/70" />
        <h2 className="relative max-w-3xl font-display text-[clamp(2.5rem,6vw,5.25rem)] leading-[0.92] font-extrabold tracking-[-0.045em]">Never let an assumption pass as a requirement.</h2>
        <div className="relative mt-8 flex flex-wrap gap-4">
          <Magnet magnetStrength={4} padding={60}>
            <Link href="/new" className="inline-flex min-h-14 items-center rounded-btn bg-land-bg px-7 text-[1.125rem] font-bold text-land-cream transition-transform hover:scale-[1.03]">Start a project →</Link>
          </Magnet>
        </div>
      </Reveal>
    </section>
  );
}

export function Landing() {
  const calm = useCalm();
  return (
    <ClickSpark sparkColor={["#ff5c2e", "#8fe3b7", "#f3c94b"]} sparkCount={9} sparkSize={12} sparkRadius={26} duration={650}>
      <main className="on-dark relative min-h-dvh overflow-x-clip bg-land-bg text-land-cream">
        {/* a floating pill: detached from the top, the page scrolls underneath it */}
        <header className="page-x pointer-events-none sticky top-4 z-30 pt-4">
          <div className="pointer-events-auto flex items-center justify-between gap-1.5 rounded-full border border-land-line bg-land-card/75 py-1.5 pr-1.5 pl-3 shadow-[0_0.875rem_2.5rem_rgba(0,0,0,0.35)] backdrop-blur-xl sm:gap-4 sm:py-2.5 sm:pr-2.5 sm:pl-7">
            <Link href="/" className="inline-flex shrink-0 items-center gap-1.5 font-display text-[1.125rem] leading-none font-bold tracking-[-0.045em] text-land-cream sm:gap-2 sm:text-[1.75rem]">
              <LogoMark />
              {/* only the mark on the narrowest phones, where the name does not fit beside the buttons */}
              <span className="max-[339px]:sr-only">
                Brief<span className="text-land-orange">Ready</span>
              </span>
            </Link>
            <nav aria-label="Page" className="hidden items-center gap-2 text-[1rem] font-semibold whitespace-nowrap text-land-mute min-[900px]:flex">
              <a href="#features" className="rounded-full px-3 py-2.5 transition-colors hover:bg-land-cream/10 hover:text-land-cream lg:px-5">Features</a>
              <a href="#privacy" className="rounded-full px-3 py-2.5 transition-colors hover:bg-land-cream/10 hover:text-land-cream lg:px-5">Privacy</a>
              <a href="#how" className="rounded-full px-3 py-2.5 transition-colors hover:bg-land-cream/10 hover:text-land-cream lg:px-5">How it works</a>
            </nav>
            <div className="flex shrink-0 items-center gap-2 text-[0.875rem] font-bold sm:gap-5 sm:text-[1rem]">
              <Link href="/login" className="whitespace-nowrap text-land-cream hover:underline">Log in</Link>
              <Link href="/signup" className="whitespace-nowrap rounded-full bg-land-orange px-3 py-2 text-land-bg transition-[filter] hover:brightness-110 sm:px-6 sm:py-3">Get started</Link>
            </div>
          </div>
        </header>
        {/* remounted when calm changes, so nothing is left in its hidden starting state */}
        <Hero key={String(calm)} />
        <Steps />
        <Marquee />
        <Privacy />
        <Worked />
        <Readiness />
        <FinalCta />
        <footer className="mx-auto flex w-full flex-wrap items-center justify-between gap-4 border-t border-land-line page-x py-8 text-[0.9375rem] text-land-mute">
          <span className="inline-flex items-center gap-2 font-display text-[1.375rem] font-bold tracking-[-0.04em] text-land-cream"><LogoMark /><span>Brief<span className="text-land-orange">Ready</span></span></span>
          <span>Never let an assumption pass as a requirement</span>
        </footer>
      </main>
    </ClickSpark>
  );
}
