"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import {
  clean, detectProjectType, detectSourceType, DEMO_CLIENT, DEMO_FIRST_PASTE, DEMO_ME, DEMO_ROLES,
  type ProjectType, type Role, type SourceType,
} from "@/lib/engine";
import { TYPE_LABEL } from "@/lib/labels";
import { usePrefs } from "@/lib/prefs";
import { createProject } from "@/lib/projects";
import { clientNameFromRoles } from "@/lib/whoIsWho";
import { PreviewSheet, type PreviewResult } from "./PreviewSheet";

/** Step one of a project: paste the client's first message, confirm the type, review, analyse. */
export function NewProject() {
  const router = useRouter();
  const prefs = usePrefs();
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [contact, setContact] = useState("");
  const [type, setType] = useState<ProjectType | "auto">("auto");
  const [preview, setPreview] = useState(false);

  const detected: ProjectType = text.trim() ? detectProjectType(text) : "informational";
  const projectType = type === "auto" ? detected : type;
  const sourceType: SourceType = text.trim() ? detectSourceType(text) : "plain";
  const guessedClient = clientNameFromRoles(clean(text, { sourceType }).speakers, {}, prefs.myName);

  function go(r: PreviewResult, demo = false) {
    const speakers = clean(r.text, { sourceType: r.sourceType, roles: r.roles, restore: r.restore }).speakers;
    const pickedClient = clientNameFromRoles(speakers, r.roles, prefs.myName);
    const clientName = client.trim() || (demo ? DEMO_CLIENT : pickedClient);
    const p = createProject({
      name: name.trim() || (clientName ? `${clientName}'s project` : "Untitled project"),
      clientName,
      contact: contact.trim(),
      projectType,
      roles: r.roles,
      paste: { text: r.text, sourceType: r.sourceType, restore: r.restore.length ? r.restore : undefined },
      demo,
    });
    router.push(`/p/${p.id}`);
  }

  function demo() {
    const p = createProject({
      name: "Rohan's Bakery website",
      clientName: DEMO_CLIENT,
      contact: "rohan@rohansbakery.in",
      projectType: "informational",
      roles: { ...DEMO_ROLES, [DEMO_ME]: "me" } as Record<string, Role>,
      paste: { text: DEMO_FIRST_PASTE, sourceType: "whatsapp" },
      demo: true,
    });
    router.push(`/p/${p.id}`);
  }

  return (
    <div className="mx-auto w-full">
      <MonoLabel tone="cantaloupe">New project</MonoLabel>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.04em] md:text-5xl">Paste the client&apos;s message</h1>
      <p className="mt-2 max-w-xl text-mute">
        An email, a WhatsApp chat or your own notes. You see exactly what will be read before anything is analysed.
      </p>

      <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_21.25rem]">
      <Card tone="lavender" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="first-paste" className="text-[0.9375rem] font-semibold">What did the client send?</label>
          <textarea
            id="first-paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            placeholder="Paste here…"
            className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1.0625rem] leading-snug placeholder:text-mute/70 focus-visible:border-ink"
          />
          <p className="text-[0.875rem] text-mute">{text.length.toLocaleString()} / 20,000 characters</p>
        </div>

        {text.trim() ? (
          <div className="flex flex-wrap items-center gap-3 rounded-btn bg-white/70 p-3">
            <span className="text-[0.9375rem]">
              Looks like a <b>{TYPE_LABEL[projectType].toLowerCase()}</b>.
            </span>
            <span role="radiogroup" aria-label="Project type" className="inline-flex overflow-hidden rounded-btn border border-ink/25">
              {(["informational", "ecommerce"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={projectType === t}
                  onClick={() => setType(t)}
                  className={"min-h-11 px-4 text-[0.9375rem] font-semibold " + (projectType === t ? "bg-ink text-on-dark" : "hover:bg-ink/5")}
                >
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </span>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Project name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rohan's Bakery website" />
          <Field label="Client name" value={client} onChange={(e) => setClient(e.target.value)} placeholder={guessedClient || "Rohan Mehta"} />
          <Field label="Contact" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={demo}
            className="min-h-11 rounded-btn px-1 font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          >
            Try the bakery demo
          </button>
          <Button variant="primary" size="lg" disabled={!text.trim() || text.length > 20000} onClick={() => setPreview(true)}>
            Review and analyse
          </Button>
        </div>
      </Card>

      <aside className="flex flex-col gap-6">
        <Card tone="lemon" className="flex-1">
          <MonoLabel tone="lemon">What happens next</MonoLabel>
          <ol className="mt-4 flex flex-col gap-4">
            {[
              ["You check it", "A preview shows exactly what will be read and who said what."],
              ["Rules read it", "Every point becomes Confirmed, Unclear, Missing or Not applicable, with the client's own words as proof."],
              ["You ask, they answer", "Open points turn into short questions you can send on WhatsApp, Slack or email."],
            ].map(([t, b], i) => (
              <li key={t} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink font-mono text-[0.875rem] font-semibold text-on-dark">{i + 1}</span>
                <span>
                  <span className="block text-[1rem] font-semibold">{t}</span>
                  <span className="block text-[0.9375rem] text-mute">{b}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
        <Card tone="cantaloupe">
          <MonoLabel tone="cantaloupe">Private by default</MonoLabel>
          <p className="mt-3 text-[0.9375rem]">
            Your paste is saved to your account. The optional AI check hides names, numbers and dates first and shows you what it sends.
          </p>
        </Card>
      </aside>
      </div>

      <PreviewSheet
        open={preview}
        text={text}
        sourceType={sourceType}
        knownRoles={{}}
        onCancel={() => setPreview(false)}
        onConfirm={(r) => {
          setPreview(false);
          go(r);
        }}
      />
    </div>
  );
}
