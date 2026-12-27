import type { ExtraReplyInput, Gap } from "@/lib/engine";
import { joined } from "@/lib/negotiateMessage";

/** The reply about extra work to use when the AI is off or cannot answer. Same gaps as the AI's. */
export function readyExtraReply(i: Pick<ExtraReplyInput, "charge" | "time" | "free" | "included" | "gaps" | "tone" | "language" | "channel">): string {
  const has = (g: Gap) => i.gaps.includes(g);
  const hi = i.language === "hinglish";
  const formal = i.tone === "formal";
  const and = hi ? "aur" : "and";
  const are = (xs: string[], one: string, many: string) => (xs.length > 1 || /\bpages$|\brounds of changes$/.test(xs[0]) ? many : one);
  const names = (xs: string[]) => joined(xs, and);
  const hello = formal ? `Dear ${has("CLIENT") ? "[CLIENT]" : "Sir or Madam"},` : `Hi${has("CLIENT") ? " [CLIENT]" : ""}${i.tone === "friendly" ? "!" : ","}`;
  const out: string[] = [];
  if (i.included.length) out.push(hi ? `${names(i.included)} toh deal mein included hai.` : `${names(i.included)} ${are(i.included, "is", "are")} part of what we agreed.`);
  if (i.free.length) out.push(hi ? `${names(i.free)} quote mein nahi tha, par is baar bina extra charge ke ho jayega.` : `${names(i.free)} ${are(i.free, "was", "were")} not in our quote, but I will include ${are(i.free, "it", "them")} this once at no extra charge.`);
  if (i.charge.length) out.push(hi ? `${names(i.charge)} hamare quote mein nahi tha. Ye add ho jayega, iska [EXTRA_PRICE] extra lagega.` : `${names(i.charge)} ${are(i.charge, "was", "were")} not in the quote we agreed. I can add ${are(i.charge, "it", "them")} for [EXTRA_PRICE] extra.`);
  if (i.time.length) out.push(hi ? `${names(i.time)} bina extra charge ke ho jayega, bas thoda time zyada lagega.` : `I can add ${names(i.time)} at no extra charge, with a little more time.`);
  if (has("NEW_DATE")) out.push(hi ? "Delivery [NEW_DATE] tak ho jayegi." : "Delivery would then be [NEW_DATE].");
  if (has("EXTRA_DAYS")) out.push(hi ? "Iske liye [EXTRA_DAYS] aur chahiye." : "It needs [EXTRA_DAYS] more.");
  if (has("FREE_TOTAL")) out.push(hi ? "Ab tak [FREE_TOTAL] ka extra kaam bina charge ke ho chuka hai." : "So far I have added [FREE_TOTAL] of extra work at no charge.");
  const text = [hello, "", out.join(" ")];
  if (i.charge.length || i.time.length) text.push("", hi ? "Kya isko add kar dein?" : formal ? "Kindly confirm if I may go ahead." : "Shall I go ahead?");
  if (i.channel === "email" && has("MY_NAME")) text.push("", formal ? "Kind regards," : i.tone === "neutral" ? "Regards," : "Best,", "[MY_NAME]");
  return text.join("\n");
}
