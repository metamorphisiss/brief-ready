"use client";

import { useState } from "react";
import type { Room } from "@/lib/engine";

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem] font-normal";

/** The most you would take off, as a percentage or an amount. Blank until you set it. */
export function RoomField({ room, onChange, hint }: { room?: Room; onChange: (room: Room | undefined) => void; hint: string }) {
  // the choice has to stick while the number is still blank
  const [blankKind, setBlankKind] = useState<Room["kind"]>("percent");
  const kind = room?.kind ?? blankKind;
  const set = (k: Room["kind"], raw: string) => {
    const n = Math.max(0, Number(raw) || 0);
    onChange(n > 0 ? { kind: k, value: k === "percent" ? Math.min(100, n) : n } : undefined);
  };
  return (
    <div className="flex max-w-sm flex-col gap-1 text-[0.9375rem] font-semibold">
      <label htmlFor="room-value">Room to negotiate</label>
      <div className="flex gap-2">
        <input id="room-value" type="number" min={0} max={kind === "percent" ? 100 : undefined} value={room?.value ?? ""} placeholder="Not set" aria-describedby="room-hint"
          onChange={(e) => set(kind, e.target.value)} className={field + " min-w-0 flex-1"} />
        <select aria-label="Percentage or amount" value={kind} className={field}
          // 10% and ₹10 are not the same offer, so the number does not carry over
          onChange={(e) => { setBlankKind(e.target.value as Room["kind"]); onChange(undefined); }}>
          <option value="percent">%</option>
          <option value="amount">₹</option>
        </select>
      </div>
      <span id="room-hint" className="text-[0.875rem] font-normal text-mute">{hint}</span>
    </div>
  );
}
