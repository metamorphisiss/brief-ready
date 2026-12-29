"use client";

import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { readScreenshot } from "@/lib/ocr";
import BorderGlow from "@/components/reactbits/BorderGlow";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { clean, detectSourceType, TOPICS, type Role, type SourceType, type TopicId } from "@/lib/engine";
import { MAX_PASTE, SOURCE_LABEL } from "@/lib/labels";
import { PreviewSheet, type PreviewResult } from "./PreviewSheet";
import { ArrowRightIcon } from "@/components/ui/icons";

const TYPES: SourceType[] = ["whatsapp", "email", "plain", "notes"];

/**
 * The universal paste bar: paste anything, see what will be kept, then analyse.
 * Enter sends, Shift+Enter is a new line, drag a .txt or .eml file onto it.
 */
export function PasteBar({
  knownRoles,
  onAnalyse,
  helper,
}: {
  knownRoles: Record<string, Role>;
  onAnalyse: (r: PreviewResult & { topic?: TopicId }) => void;
  /** Optional extra action, e.g. the demo's "paste the client's reply". */
  helper?: { label: string; text: string };
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<SourceType | "auto">("auto");
  const [preview, setPreview] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const shot = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState<TopicId | "">("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();

  // auto-grow
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 220) + "px";
  }, [text]);

  const detected: SourceType = text.trim() ? detectSourceType(text) : "plain";
  const effective: SourceType = type === "auto" ? detected : type;
  const count = text.trim() ? clean(text, { sourceType: effective, roles: knownRoles }).messages.length : 0;
  const tooLong = text.length > MAX_PASTE;
  const expanded = open || Boolean(text.trim()) || reading !== null || dragging;

  function send() {
    if (!text.trim()) return;
    if (tooLong) {
      toast("That is long. Trim it to 20,000 characters first.");
      return;
    }
    setPreview(true);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  async function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (f.type.startsWith("image/")) return readImage(f);
    if (!/\.(txt|eml)$/i.test(f.name)) {
      toast("Drop a .txt or .eml file, a screenshot, or paste the text.");
      return;
    }
    setText(await f.text());
  }

  /** Screenshot to text, on this device. The text lands in the box so you can fix it before anything is read. */
  async function readImage(f: File) {
    setReading(0);
    try {
      const out = await readScreenshot(f, setReading);
      if (!out) toast("No text found in that image.");
      else {
        setText((t) => (t.trim() ? t.trimEnd() + "\n\n" + out : out));
        toast("Text read from the screenshot. Check it, then review.");
      }
    } catch {
      toast("Could not read that image. Try a clearer screenshot, or paste the text.");
    } finally {
      setReading(null);
    }
  }

  return (
    <div
      className="sticky bottom-20 z-20 md:bottom-4"
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <BorderGlow
        backgroundColor="#143A36"
        glowColor="254 100% 83%"
        colors={["#8FE3B7", "#FF5C2E", "#F3C94B"]}
        borderRadius={22}
        glowRadius={26}
        glowIntensity={0.9}
        animated={false}
        className="shadow-[0_0.5rem_1.875rem_rgba(13,42,40,0.14)]"
      >
        {/* phones, closed: one row, so this bar and the bottom menu leave room to read */}
        {!expanded ? (
          <div className="flex items-center md:hidden">
            {helper ? (
              <button type="button" onClick={() => setText(helper.text)} className="min-h-12 min-w-0 flex-1 truncate pl-4 text-left text-[0.9375rem] font-semibold underline decoration-ink/30 underline-offset-4">
                {helper.label}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                requestAnimationFrame(() => ref.current?.focus());
              }}
              aria-expanded={false}
              aria-label="Paste what your client sent"
              className={(helper ? "shrink-0" : "w-full") + " flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-left"}
            >
              {helper ? null : <span className="truncate text-[0.9375rem] text-mute">Paste what your client sent…</span>}
              <span className="inline-flex shrink-0 items-center gap-1 rounded-chip bg-ink px-3 py-1.5 text-[0.875rem] font-semibold text-on-dark">
                Paste
                <ArrowRightIcon width={15} height={15} />
              </span>
            </button>
          </div>
        ) : null}
        <div className={(expanded ? "flex" : "hidden") + " flex-col gap-2 p-3 md:flex md:p-4 " + (dragging ? "bg-lavender/20" : "")}>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="paste-type">What kind of text is this?</label>
            <select
              id="paste-type"
              value={type}
              onChange={(e) => setType(e.target.value as SourceType | "auto")}
              className="min-h-9 rounded-chip border border-ink/25 bg-white/70 px-3 text-[0.875rem] font-semibold"
            >
              <option value="auto">Auto: {SOURCE_LABEL[detected]}</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>{SOURCE_LABEL[t]}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="paste-topic">Which topic is this a reply to?</label>
            <select
              id="paste-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as TopicId | "")}
              className="min-h-9 rounded-chip border border-ink/25 bg-white/70 px-3 text-[0.875rem] font-semibold"
            >
              <option value="">Reply to: any topic</option>
              {TOPICS.filter((t) => t !== "Meet").map((t) => (
                <option key={t} value={t}>Reply to: {t}</option>
              ))}
            </select>
            {text.trim() ? (
              <span className="mono-label">
                {SOURCE_LABEL[effective]} · {count} {count === 1 ? "message" : "messages"}
              </span>
            ) : (
              <span className="mono-label hidden sm:inline">Paste an email thread, a WhatsApp chat, a reply or your own notes</span>
            )}
            <input
              ref={shot}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Choose a screenshot to read"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void readImage(f);
              }}
            />
            <button
              type="button"
              disabled={reading !== null}
              onClick={() => shot.current?.click()}
              title="Reads the text in a chat screenshot, on this device"
              className="min-h-9 rounded-chip border border-ink/25 bg-white/70 px-3 text-[0.875rem] font-semibold hover:border-ink disabled:opacity-60"
            >
              {reading === null ? "Read a screenshot" : `Reading… ${Math.round(reading * 100)}%`}
            </button>
            {helper ? (
              <button type="button" onClick={() => setText(helper.text)} className="ml-auto min-h-9 rounded-btn px-2 text-[0.875rem] font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
                {helper.label}
              </button>
            ) : null}
            {!text.trim() && reading === null ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={(helper ? "" : "ml-auto ") + "min-h-9 rounded-btn px-2 text-[0.875rem] font-semibold text-mute underline decoration-ink/30 underline-offset-4 hover:text-ink md:hidden"}
              >
                Hide
              </button>
            ) : null}
          </div>
          <div className="flex items-end gap-3">
            <textarea
              ref={ref}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              aria-label="Paste what your client sent"
              placeholder="Paste what your client sent. Enter to review, Shift+Enter for a new line."
              className="max-h-[13.75rem] min-h-12 flex-1 resize-none rounded-btn bg-transparent px-2 py-3 text-[1.0625rem] leading-snug placeholder:text-mute/80 focus-visible:outline-none"
            />
            <Button variant="primary" size="md" onClick={send} disabled={!text.trim()} aria-label="Review what was pasted">
              Review
              <ArrowRightIcon width={18} height={18} />
            </Button>
          </div>
          {tooLong ? (
            <p role="alert" className="flex flex-wrap items-center gap-3 text-[0.9375rem] text-watermelon-text">
              {text.length.toLocaleString()} characters is more than the 20,000 limit.
              <button type="button" className="min-h-9 font-semibold underline" onClick={() => setText(text.slice(0, MAX_PASTE))}>
                Trim to 20,000
              </button>
            </p>
          ) : null}
        </div>
      </BorderGlow>

      <PreviewSheet
        open={preview}
        text={text}
        sourceType={effective}
        knownRoles={knownRoles}
        onCancel={() => setPreview(false)}
        onConfirm={(r) => {
          setPreview(false);
          setText("");
          setOpen(false);
          onAnalyse({ ...r, topic: topic || undefined });
          setTopic("");
        }}
      />
    </div>
  );
}
