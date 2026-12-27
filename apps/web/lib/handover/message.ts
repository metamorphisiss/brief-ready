import { inr } from "@/lib/money";
import { finish, type MessageBase, type WrittenMessage } from "@/lib/quoteMessage";

/** The message that goes with the handover link. Plain templates: no AI. */
export function handoverMessage(i: MessageBase & { url: string; left: number }): WrittenMessage {
  const open = {
    friendly: `${i.subjectName} is done! I've put everything in one place for you:`,
    neutral: `${i.subjectName} is done. Everything is in one place here:`,
    formal: `${i.subjectName} is complete. Please find everything in one place here:`,
  }[i.tone];
  const keep = {
    friendly: "Save the link, so you can find it all again later.",
    neutral: "Please save the link, so you can find it again later.",
    formal: "Kindly save the link for future reference.",
  }[i.tone];
  const due = i.left > 0 ? ["", `It also shows what is left to pay: ${inr(i.left)}.`] : [];
  return finish(i, `Everything for ${i.subjectName}`, [open, i.url, ...due, "", keep]);
}
