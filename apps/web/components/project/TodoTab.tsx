"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import type { Analysis } from "@/lib/engine";
import { usePrefs } from "@/lib/prefs";
import { addTodo, removeTodo, tickTodo, type Project } from "@/lib/projects";
import { PHASES, tasksFor, type Phase, type Task } from "@/lib/todo";
import { cn } from "@/lib/cn";

function Row({ project, t }: { project: Project; t: Task }) {
  return (
    <li className="flex items-center gap-2 border-b border-line last:border-b-0">
      <label className={cn("flex min-h-12 flex-1 items-center gap-3 text-[1.0625rem]", !t.auto && "cursor-pointer")}>
        <input
          type="checkbox"
          checked={t.done}
          disabled={t.auto}
          onChange={(e) => tickTodo(project.id, t.id, e.target.checked, !!t.own)}
          className="size-5 accent-[var(--dot-ok)]"
        />
        <span className={cn(t.done && "text-mute line-through")}>{t.text}</span>
      </label>
      {t.auto ? <span className="text-[0.875rem] text-mute">ticked for you</span> : null}
      {t.own ? (
        <button type="button" aria-label={`Remove ${t.text}`} onClick={() => removeTodo(project.id, t.id)} className="min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink">
          Remove
        </button>
      ) : null}
    </li>
  );
}

function AddTask({ project, phase }: { project: Project; phase: Phase }) {
  const [text, setText] = useState("");
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        addTodo(project.id, phase, text.trim());
        setText("");
      }}
    >
      <label className="sr-only" htmlFor={`add-${phase}`}>Add your own task</label>
      <input id={`add-${phase}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add your own task" className="min-h-11 min-w-0 flex-1 rounded-btn border border-line bg-white/70 px-3 text-[1rem]" />
      <Button type="submit" variant="dark" size="sm">Add</Button>
    </form>
  );
}

/** Planning, building, revision, deployment. Most of it ticks itself as the project moves. */
export function TodoTab({ project, analysis }: { project: Project; analysis: Analysis }) {
  const prefs = usePrefs();
  const tasks = tasksFor(project, analysis, prefs.quote.includedRevisions);
  const phases = PHASES.map((p) => {
    const list = tasks.filter((t) => t.phase === p.id);
    return { ...p, list, done: list.filter((t) => t.done).length };
  });
  const current = phases.find((p) => p.done < p.list.length)?.id ?? "deployment";

  return (
    <div className="flex flex-col gap-4">
      <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Phases">
        {phases.map((p, i) => (
          <li key={p.id} aria-current={p.id === current ? "step" : undefined} className={cn("rounded-card p-4", p.id === current ? "bg-watermelon" : "panel-cream")}>
            <p className="font-mono text-[0.875rem]">0{i + 1}</p>
            <p className="font-display text-[clamp(1.0625rem,5.5vw,1.5rem)] font-extrabold tracking-tight">{p.title}</p>
            <p className="text-[0.875rem] font-semibold">{p.done} of {p.list.length} done</p>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-ink/15">
              <span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${p.list.length ? (p.done / p.list.length) * 100 : 0}%` }} />
            </span>
          </li>
        ))}
      </ol>

      {phases.map((p) => (
        <Section key={`${p.id}-${p.id === current}`} title={p.title} summary={`${p.done} of ${p.list.length}`} defaultOpen={p.id === current}>
          <ul>
            {p.list.map((t) => <Row key={t.id} project={project} t={t} />)}
          </ul>
          <AddTask project={project} phase={p.id} />
        </Section>
      ))}
    </div>
  );
}
