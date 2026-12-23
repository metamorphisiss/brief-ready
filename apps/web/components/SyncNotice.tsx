"use client";

import { Card } from "@/components/ui/Card";
import { useSyncStatus } from "@/lib/sync";

/** Shown only when saving to the account fails, so it never fails silently. */
export function SyncNotice() {
  if (useSyncStatus() !== "error") return null;
  return (
    <Card tone="cantaloupe" role="status" className="mb-4 text-[0.9375rem]">
      Your projects are not reaching your account right now. They are safe in this browser, and we will try again when you make a change or come back to this tab.
    </Card>
  );
}
