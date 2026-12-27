"use client";

import { ErrorNotice } from "@/components/ErrorNotice";

/** Inside the app the navigation stays, so one broken page does not block the others. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="py-10">
      <ErrorNotice error={error} retry={retry} home={{ href: "/home", label: "Back to Home" }} />
    </div>
  );
}
