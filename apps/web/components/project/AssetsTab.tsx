"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Chip, type ChipStatus } from "@/components/ui/Chip";
import { FolderIcon, PlusIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { briefToMarkdown, briefToText, buildBrief, type Analysis } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { TYPE_LABEL } from "@/lib/labels";
import { DEFAULT_ASSET_FOLDERS, setAssets, type AssetFolder, type AssetStatus, type Project } from "@/lib/projects";
import { cn } from "@/lib/cn";
import { Board } from "./Board";

const shortDay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

const STATUS: Record<AssetStatus, { chip: ChipStatus; label: (f: AssetFolder) => string; name: string }> = {
  not_asked: { chip: "missing", label: () => "Not asked", name: "Not asked" },
  asked: { chip: "unclear", label: (f) => `Asked ${shortDay(f.askedAt)}`.trim(), name: "Asked" },
  partial: { chip: "unclear", label: () => "Partial", name: "Partial" },
  received: { chip: "confirmed", label: () => "Received", name: "Received" },
  saved: { chip: "ruled_out", label: () => "Saved", name: "Saved" },
};

function FolderTile({ f, onChange }: { f: AssetFolder; onChange: (next: AssetFolder) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const s = STATUS[f.status];
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="grid size-12 place-items-center rounded-btn bg-lavender text-ink">
          <FolderIcon width={26} height={26} />
        </span>
        <Chip status={s.chip} label={s.label(f)} />
      </div>
      <div>
        <h3 className="font-display text-[1.25rem] leading-tight font-bold tracking-tight">{f.name}</h3>
        <p className="text-[1rem] text-mute">{f.files.length === 0 ? "No files" : `${f.files.length} ${f.files.length === 1 ? "file" : "files"}`}</p>
      </div>
      {f.files.length ? (
        <ul className="text-[0.875rem] text-mute">
          {f.files.slice(0, 3).map((x, i) => (
            <li key={`${x.name}-${x.size}-${i}`} className="truncate">{x.name} · {kb(x.size)}</li>
          ))}
          {f.files.length > 3 ? <li>and {f.files.length - 3} more</li> : null}
        </ul>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          multiple
          className="sr-only"
          aria-label={`Add files to ${f.name}`}
          onChange={(e) => {
            const added = [...(e.target.files ?? [])].map((x) => ({ name: x.name, size: x.size }));
            if (added.length) {
              onChange({ ...f, files: [...f.files, ...added], status: f.status === "not_asked" || f.status === "asked" ? "received" : f.status });
            }
            e.target.value = "";
          }}
        />
        <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
          <PlusIcon width={16} height={16} />
          Add files
        </Button>
        <label className="inline-flex items-center">
          <span className="sr-only">Status of {f.name}</span>
          <select
            value={f.status}
            onChange={(e) => onChange({ ...f, status: e.target.value as AssetStatus })}
            className="min-h-9 rounded-chip border border-ink/20 bg-card px-2 text-[0.875rem] font-semibold text-ink"
          >
            {(Object.keys(STATUS) as AssetStatus[]).map((k) => (
              <option key={k} value={k}>{STATUS[k].name}</option>
            ))}
          </select>
        </label>
      </div>
    </Card>
  );
}

/** Assets, as in the layout reference: folders, what is still needed from the client, the features doc. */
export function AssetsTab({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const folders = project.assets ?? DEFAULT_ASSET_FOLDERS();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [request, setRequest] = useState<string | null>(null);
  const save = (next: AssetFolder[]) => setAssets(project.id, next);

  const needed = folders.filter((f) => f.status === "not_asked" || f.status === "asked" || f.status === "partial");
  const first = (project.clientName || "there").trim().split(/\s+/)[0];

  async function copyRequest() {
    const list = needed.map((f, i) => `${i + 1}. ${f.name}`).join("\n");
    const message = `Hi ${first}! To keep ${project.name} moving, could you send over:\n${list}\n\nThanks!`;
    setRequest(message);
    const ok = await copyText(message);
    toast(ok ? "Copied. Marked as asked." : "Could not copy. Select the text and copy it yourself.");
    if (ok) {
      const now = new Date().toISOString();
      save(folders.map((f) => (f.status === "not_asked" && needed.some((n) => n.id === f.id) ? { ...f, status: "asked", askedAt: now } : f)));
    }
  }

  const brief = buildBrief(analysis, { projectName: project.name, clientName: project.clientName, projectTypeLabel: TYPE_LABEL[project.projectType] }, project.overrides);
  const text = briefToText(brief);
  const md = briefToMarkdown(brief);

  function download() {
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name.replace(/[^\w]+/g, "-").toLowerCase()}-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
        {folders.map((f) => (
          <FolderTile key={f.id} f={f} onChange={(next) => save(folders.map((x) => (x.id === f.id ? next : x)))} />
        ))}
        {adding ? (
          <form
            className="flex flex-col justify-center gap-3 rounded-card border-[1.5px] border-dashed border-ink/30 bg-white/40 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim();
              if (!n) return;
              save([...folders, { id: `f${Date.now()}`, name: n, status: "not_asked", files: [] }]);
              setName("");
              setAdding(false);
            }}
          >
            <label className="text-[0.9375rem] font-semibold" htmlFor="new-folder">Folder name</label>
            <input
              id="new-folder"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product photos"
              className="min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem]"
            />
            <div className="flex gap-2">
              <Button type="submit" variant="dark" size="sm">Add folder</Button>
              <Button variant="outline" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="grid min-h-[11rem] place-items-center rounded-card border-[1.5px] border-dashed border-ink/30 bg-white/40 p-5 text-[1.125rem] font-semibold text-mute transition-colors hover:border-ink hover:bg-white hover:text-ink"
          >
            <span className="flex items-center gap-2">
              <PlusIcon width={22} height={22} />
              New folder
            </span>
          </button>
        )}
      </div>

      <section
        aria-label="Still needed from the client"
        className={cn("flex flex-wrap items-center justify-between gap-4 panel-cream rounded-card border-2 p-5", needed.length ? "border-lavender-text" : "border-line")}
      >
        <div>
          <MonoLabel>Still needed from the client</MonoLabel>
          <p className="mt-2 text-[1.125rem] font-semibold">{needed.length ? needed.map((f) => f.name).join(" · ") : "Nothing. Every folder is received or saved."}</p>
        </div>
        {needed.length ? (
          <Button variant="dark" onClick={copyRequest}>Copy asset request</Button>
        ) : null}
        {request ? (
          <label className="flex basis-full flex-col gap-1 text-[0.875rem] text-mute">
            The message, to copy by hand if the button could not
            <textarea readOnly value={request} rows={Math.min(8, request.split("\n").length + 1)} className="w-full rounded-btn border border-ink/20 bg-card p-3 text-[1rem] text-ink" onFocus={(e) => e.currentTarget.select()} />
          </label>
        ) : null}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card tone="lemon">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MonoLabel tone="lemon">Features doc</MonoLabel>
            <span className="flex gap-2">
              <Button variant="outline" size="sm" onClick={async () => toast((await copyText(text)) ? "Copied" : "Could not copy.")}>Copy text</Button>
              <Button variant="outline" size="sm" onClick={download}>.md</Button>
            </span>
          </div>
          <pre className="mt-3 max-h-64 overflow-auto rounded-btn bg-white/70 p-4 font-sans text-[0.9375rem] leading-relaxed whitespace-pre-wrap">{text}</pre>
        </Card>
        <Board project={project} />
      </div>
    </div>
  );
}
