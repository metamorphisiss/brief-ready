import { type Approach, type Channel, type Gap, type MessageTone, type ReplyLanguage } from "@/lib/engine";

export interface ReadyReply {
  approach: Approach;
  removed: string[];
  extras: string[];
  gaps: Gap[];
  tone: MessageTone;
  language: ReplyLanguage;
  channel: Channel;
}

export const joined = (xs: string[], and: string) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs.at(-1)}`);

/** The reply to use when the AI is off or cannot answer. Same gaps as the AI's, so the prices are filled in the same way. */
export function readyReply(i: ReadyReply): string {
  const has = (g: Gap) => i.gaps.includes(g);
  const hi = i.language === "hinglish";
  const work = i.removed.length > 0;
  const formal = i.tone === "formal";
  const hello = formal ? `Dear ${has("CLIENT") ? "[CLIENT]" : "Sir or Madam"},` : `Hi${has("CLIENT") ? " [CLIENT]" : ""}${i.tone === "friendly" ? "!" : ","}`;
  const out: string[] = [];

  if (i.approach === "cut") {
    out.push(hi ? "Budget ki baat samajh aa gayi." : formal ? "Thank you for being open about the budget." : "Thanks for telling me about the budget.");
    if (work) out.push(hi ? `Agar abhi ke liye ye hata dein: ${joined(i.removed, "aur")}, toh total [NEW_PRICE] ho jayega.` : `If we leave out ${joined(i.removed, "and")} for now, the total comes to [NEW_PRICE].`);
    if (has("NEW_DATE")) out.push(hi ? `${work ? "Delivery" : "Agar delivery"} [NEW_DATE] ko rakhein${work ? "ge." : ", toh rush fee nahi lagegi aur total [NEW_PRICE] ho jayega."}` : work ? "Delivery would move to [NEW_DATE]." : "If delivery can move to [NEW_DATE], there is no rush fee and the total comes to [NEW_PRICE].");
    if (work) out.push(hi ? "Baad mein kabhi bhi add kar sakte hain." : "We can always add it later.");
  } else if (i.approach === "discount") {
    out.push(hi ? "Same kaam [OLD_PRICE] ki jagah [NEW_PRICE] mein ho jayega." : "For the same work, I can do [NEW_PRICE] instead of [OLD_PRICE].");
  } else {
    out.push(hi ? "[OLD_PRICE] mein quote ka poora kaam aata hai, isliye price same rahega. Agar budget fix hai, toh hum kaam thoda kam karke price kam kar sakte hain." : "The [OLD_PRICE] covers all the work in the quote, so I would like to keep it there. If the budget is fixed, we can look at a smaller version.");
  }
  if (i.extras.length) out.push(hi ? `${joined(i.extras, "aur")} alag kaam hai, uska price alag se bhej sakte hain.` : `You also mentioned ${joined(i.extras, "and")}. That is separate work, so I can price it for you separately.`);
  const ask = hi ? "Aapko kya theek lagta hai?" : formal ? "Kindly let me know how you would like to proceed." : "What works best for you?";
  const text = [hello, "", out.join(" "), "", ask];
  if (i.channel === "email" && has("MY_NAME")) text.push("", formal ? "Kind regards," : i.tone === "neutral" ? "Regards," : "Best,", "[MY_NAME]");
  return text.join("\n");
}
