"use client";

import { useState } from "react";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import {
  OWN_DEFAULT_MODELS,
  setAiPrefs,
  switchOwnProvider,
  updateOwnField,
  useAiPrefs,
  type AiMode,
  type OwnProvider,
} from "@/lib/ai/prefs";
import { cn } from "@/lib/cn";

const MODES: { id: AiMode; title: string; body: string }[] = [
  { id: "hosted", title: "Free chain", body: "Our server tries free models in order and falls back if one is busy. Nothing is paid, and a few checks a day per person." },
  { id: "own", title: "My own key", body: "Use your own account with Groq, OpenRouter, Gemini or Claude. The key stays in this browser and is sent only to that provider." },
  { id: "local", title: "Local model", body: "Run a model on your own computer, for example with Ollama. Nothing leaves your device." },
  { id: "off", title: "Off", body: "Rules only. Every label is still decided by code, and the app works the same, with fewer points found." },
];

const PROVIDERS: { id: OwnProvider; label: string; model: string }[] = [
  { id: "groq", label: "Groq", model: OWN_DEFAULT_MODELS.groq },
  { id: "openrouter", label: "OpenRouter", model: OWN_DEFAULT_MODELS.openrouter },
  { id: "gemini", label: "Google Gemini", model: OWN_DEFAULT_MODELS.gemini },
  { id: "anthropic", label: "Claude (Anthropic)", model: OWN_DEFAULT_MODELS.anthropic },
  { id: "custom", label: "Other (OpenAI-compatible)", model: OWN_DEFAULT_MODELS.custom },
];

export function AiSettings() {
  const p = useAiPrefs();
  const [showKey, setShowKey] = useState(false);
  return (
    <Card tone="lavender" className="flex flex-col gap-5">
      <MonoLabel tone="lavender">AI check</MonoLabel>
      <p className="text-[0.9375rem]">
        AI only points at evidence in the client&apos;s words. Code checks that every quote is found, word for word, in the original before anything changes.
        Names, numbers and dates are hidden before anything is sent.
      </p>

      <div role="radiogroup" aria-label="AI mode" className="grid gap-3 md:grid-cols-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={p.mode === m.id}
            onClick={() => setAiPrefs({ mode: m.id })}
            className={cn("rounded-card border p-4 text-left transition-colors", p.mode === m.id ? "border-ink bg-white" : "border-ink/20 bg-white/50 hover:border-ink/40")}
          >
            <span className="font-display text-xl font-bold tracking-tight">{m.title}</span>
            <span className="mt-1 block text-[0.9375rem] text-mute">{m.body}</span>
          </button>
        ))}
      </div>

      {p.mode === "hosted" ? (
        <label className="flex min-h-11 items-start gap-3 rounded-btn bg-white/60 p-3 text-[0.9375rem]">
          <input type="checkbox" className="mt-1 size-4 accent-[var(--lavender-text)]" checked={p.allowTraining} onChange={(e) => setAiPrefs({ allowTraining: e.target.checked })} />
          <span>
            <b>Also allow providers that may use my data to improve their products.</b> Off by default. Google says free-tier Gemini content may be used this way. Only masked text is ever sent.
          </span>
        </label>
      ) : null}

      {p.mode === "own" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[0.9375rem] font-semibold">
            Provider
            <select
              value={p.own.provider}
              onChange={(e) => {
                const id = e.target.value as OwnProvider;
                setShowKey(false);
                setAiPrefs({ own: switchOwnProvider(p.own, id) });
              }}
              className="min-h-11 rounded-btn border border-ink/25 bg-white/70 px-3 font-normal"
            >
              {PROVIDERS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
          <Field label="Model" value={p.own.model} onChange={(e) => setAiPrefs({ own: updateOwnField(p.own, { model: e.target.value }) })} placeholder="model id" />
          {p.own.provider === "custom" ? (
            <Field label="Base URL" value={p.own.baseUrl} onChange={(e) => setAiPrefs({ own: updateOwnField(p.own, { baseUrl: e.target.value }) })} placeholder="https://host/v1" />
          ) : null}
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <Field
              label="API key"
              type={showKey ? "text" : "password"}
              autoComplete="off"
              value={p.own.key}
              onChange={(e) => setAiPrefs({ own: updateOwnField(p.own, { key: e.target.value }) })}
              hint="Saved only in this browser. Anyone using this browser profile could read it, so use a key with a spending limit."
            />
            <button type="button" className="min-h-9 self-start text-[0.875rem] font-semibold underline underline-offset-4" onClick={() => setShowKey((s) => !s)}>
              {showKey ? "Hide key" : "Show key"}
            </button>
          </div>
        </div>
      ) : null}

      {p.mode === "local" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Server address" value={p.local.baseUrl} onChange={(e) => setAiPrefs({ local: { ...p.local, baseUrl: e.target.value } })} />
          <Field label="Model" value={p.local.model} onChange={(e) => setAiPrefs({ local: { ...p.local, model: e.target.value } })} />
          <p className="text-[0.875rem] text-mute md:col-span-2">
            With Ollama, start it with <code className="rounded bg-white/70 px-1">OLLAMA_ORIGINS=*</code> so this page is allowed to talk to it, and pull the model first.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
