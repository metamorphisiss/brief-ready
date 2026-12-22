"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { CopyIcon } from "@/components/ui/icons";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "features", label: "Features" },
  { id: "messages", label: "Messages" },
  { id: "assets", label: "Assets" },
  { id: "hosting", label: "Hosting and domain" },
  { id: "history", label: "History" },
];

/** Interactive primitives: tabs, dialog, toast. */
export function Demo() {
  const [tab, setTab] = useState("overview");
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  return (
    <div className="flex flex-col gap-8">
      <Tabs items={TABS} value={tab} onChange={setTab}>
        <p className="text-mute">
          Active tab: <b className="text-ink">{TABS.find((t) => t.id === tab)?.label}</b>. Use the arrow keys
          to move between tabs.
        </p>
      </Tabs>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => toast("Copied")}>
          <CopyIcon width={18} height={18} />
          Copy (shows a toast)
        </Button>
        <Button variant="outline" onClick={() => setOpen(true)}>
          Open dialog
        </Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete this project?">
        <p className="text-mute">
          This removes the project, its pastes and its history. This cannot be undone.
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="primary" onClick={() => setOpen(false)}>
            Delete
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep it
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
