"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { deleteEverything, exportAll, useProjects } from "@/lib/projects";

/** Everything lives in this browser. These two buttons are the whole "my data" story. */
export function DataCard() {
  const { toast } = useToast();
  const projects = useProjects();
  const [confirming, setConfirming] = useState(false);

  function download() {
    const url = URL.createObjectURL(new Blob([exportAll()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefready-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported.");
  }

  return (
    <Card tone="plain" className="flex flex-col gap-4">
      <MonoLabel>Your data</MonoLabel>
      <p className="max-w-2xl text-[0.9375rem]">
        {projects?.length ?? 0} {projects?.length === 1 ? "project is" : "projects are"} saved in this browser, and nowhere else. Export a copy any time. Deleting removes every project, quote and payment plan from this browser and cannot be undone.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={download}>Export everything (JSON)</Button>
        {confirming ? (
          <>
            <Button variant="dark" onClick={() => { deleteEverything(); setConfirming(false); toast("Everything was deleted from this browser."); }}>Yes, delete everything</Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>Keep it</Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>Delete everything…</Button>
        )}
      </div>
    </Card>
  );
}
