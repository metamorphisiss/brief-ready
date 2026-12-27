"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { deleteAllData, deleteAllDataWithLinks } from "@/lib/deleteAll";
import { exportAll, useProjects, useStorageFull } from "@/lib/projects";
import { useSyncStatus } from "@/lib/sync";

/** Where the projects are kept, how to take them out, and how to remove them. */
export function DataCard() {
  const { toast } = useToast();
  const projects = useProjects();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failedLinks, setFailedLinks] = useState(0);
  const status = useSyncStatus();
  const full = useStorageFull();
  const synced = status !== "off";
  const where =
    full && status !== "saved" && status !== "saving" ? "open in this tab, but the latest changes are not saved because this browser's storage is full"
    : status === "off" ? "saved in this browser, and nowhere else"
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

  async function removeAll() {
    setBusy(true);
    const res = await deleteAllDataWithLinks();
    setBusy(false);
    if (!res.deleted) {
      setFailedLinks(res.failed);
      return;
    }
    setFailedLinks(0);
    setConfirming(false);
    toast(res.closed ? "Everything was deleted and your client links were turned off." : "Everything was deleted.");
  }

  function forceRemoveAll() {
    deleteAllData();
    setFailedLinks(0);
    setConfirming(false);
    toast("Everything was deleted. Any link that could not be reached will stay open until it expires.");
  }

  return (
    <Card tone="plain" className="flex flex-col gap-4">
      <MonoLabel>Your data</MonoLabel>
      <p className="text-[0.9375rem]">
        {count} {count === 1 ? "project is" : "projects are"} {where}. Export a copy any time. Deleting turns off and clears any client links, then removes every project, quote and payment plan {synced ? "from your account and this browser" : "from this browser"}, and the AI keys saved in this browser. Your rates and name stay. It cannot be undone.
      </p>
      {failedLinks > 0 ? (
        <p role="alert" className="rounded-btn bg-lemon px-4 py-3 text-[0.9375rem] font-medium text-ink">
          Could not turn off {failedLinks} client {failedLinks === 1 ? "link" : "links"}, so your projects are still here. Any link that did close stays off, with its answers saved. Try again when you are online, or delete anyway (those links will stay open until they expire).
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={download} disabled={busy}>Export everything (JSON)</Button>
        {confirming ? (
          <>
            <Button variant="dark" disabled={busy} onClick={() => void removeAll()}>
              {busy ? "Turning off links…" : failedLinks > 0 ? "Try again" : "Yes, delete everything"}
            </Button>
            {failedLinks > 0 ? (
              <Button variant="outline" disabled={busy} onClick={forceRemoveAll}>Delete anyway</Button>
            ) : null}
            <Button variant="outline" disabled={busy} onClick={() => { setConfirming(false); setFailedLinks(0); }}>Keep it</Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>Delete everything…</Button>
        )}
      </div>
    </Card>
  );
}
