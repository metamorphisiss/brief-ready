import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

const preview = {
  title: "BriefReady: know exactly what your client agreed to",
  description: "Paste a client's message. See what's confirmed, what's unclear and what to ask next.",
};

export const metadata: Metadata = {
  title: "BriefReady: never let an assumption pass as a requirement",
  description: "Paste what your client sent. See what was confirmed, what is unclear and what is missing, with their exact words as proof.",
  // what WhatsApp and others show when the link is shared; the picture is opengraph-image.png beside this file
  openGraph: { ...preview, type: "website", siteName: "BriefReady", url: "/", locale: "en_IN" },
  twitter: { ...preview, card: "summary_large_image" },
};

export default function LandingPage() {
  return <Landing />;
}
