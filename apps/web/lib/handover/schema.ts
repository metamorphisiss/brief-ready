import { z } from "zod";
import { PACK_LIMITS as L, safeLink, type Pack } from "@/lib/handover/pack";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const name = z.string().max(L.name);
const text = z.string().max(L.text);
const money = z.number().finite();

/** What the server accepts for a page. Unknown fields are dropped, so nothing extra can be stored by mistake. */
export const PackSchema: z.ZodType<Pack> = z.object({
  projectName: name.min(1),
  clientName: name,
  fromName: name,
  preparedOn: day,
  note: z.string().max(L.note),
  agreed: z.object({ price: money.optional(), acceptedOn: day.optional(), lines: z.array(z.object({ label: name, text })).max(L.lines) }).nullable(),
  files: z.array(z.object({ name, url: z.string().max(L.url).refine((u) => safeLink(u) === u) })).max(L.files).nullable(),
  hosting: z.object({
    rows: z.array(z.object({ title: name, text })).max(L.rows),
    renewals: z.array(z.object({ label: name, date: day })).max(L.rows),
    logins: z.array(z.object({ what: name, how: name, on: day.optional() })).max(L.rows),
  }).nullable(),
  payments: z.object({
    rows: z.array(z.object({ label: name, amount: money, paid: z.boolean(), date: day.optional() })).max(L.rows),
    paid: money,
    left: money,
    upiId: name.optional(),
  }).nullable(),
});
