"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { useStorageFull } from "@/lib/projects";
import { useSyncStatus } from "@/lib/sync";

/** Shown only when a change may be lost, so it never happens silently. With the account up to date, full storage is no risk. */
export function SyncNotice() {
  const status = useSyncStatus();
  const full = useStorageFull();
  if (status !== "error" && !(full && status === "off")) return null;
  return (
    <Card tone="cantaloupe" role="status" className="mb-4 text-[0.9375rem]">
      {!full ? (
        "Your projects are not reaching your account right now. They are safe in this browser, and we will try again when you make a change or come back to this tab."
      ) : status === "error" ? (
        "This browser's storage is full and your account can't be reached. Keep this tab open until your changes are saved. We will try again when you make a change or come back to this tab."
      ) : (
        <>
          This browser&rsquo;s storage is full, so new changes will be lost when you close or reload this tab.{" "}
          <Link href="/settings" className="font-semibold underline underline-offset-4">Export a copy in Settings</Link>
        </>
      )}
    </Card>
  );
}
