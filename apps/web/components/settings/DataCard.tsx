"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { deleteAllData } from "@/lib/deleteAll";
import { exportAll, useProjects } from "@/lib/projects";
import { useSyncStatus } from "@/lib/sync";

/** Where the projects are kept, how to take them out, and how to remove them. */
export function DataCard() {
  const { toast } = useToast();
  const projects = useProjects();
  const [confirming, setConfirming] = useState(false);
  const status = useSyncStatus();
  const synced = status !== "off";
  const where =
    status === "off" ? "saved in this browser, and nowhere else"
    : status === "error" ? "saved in this browser, but not every change has reached your account yet"
    : "saved to your account, so you find them on any device you log in on";
  const count = projects?.length ?? 0;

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
      <p className="text-[0.9375rem]">
        {count} {count === 1 ? "project is" : "projects are"} {where}. Export a copy any time. Deleting removes every project, quote and payment plan {synced ? "from your account and this browser" : "from this browser"}, and the AI keys saved in this browser. Your rates and name stay. It cannot be undone.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={download}>Export everything (JSON)</Button>
        {confirming ? (
          <>
            <Button variant="dark" onClick={() => { deleteAllData(); setConfirming(false); toast("Everything was deleted."); }}>Yes, delete everything</Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>Keep it</Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>Delete everything…</Button>
        )}
      </div>
    </Card>
  );
}
