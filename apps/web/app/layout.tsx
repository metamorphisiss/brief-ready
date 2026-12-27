import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  variable: "--font-bricolage",
  weight: "600 800",
  style: "normal",
  display: "swap",
});

const geist = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "500",
  style: "normal",
  display: "swap",
});

/** Link previews need full addresses. Unset, Next uses the deployment's own address on Vercel, and localhost elsewhere. */
function siteUrl(): URL | undefined {
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL;
  return url && URL.canParse(url) ? new URL(url) : undefined;
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: "BriefReady",
  description:
    "Paste what your client sent. See what was confirmed, what's unclear and what's missing, with their exact words as proof.",
};

export const viewport: Viewport = {
  themeColor: "#0d2a28",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${geist.variable} ${geistMono.variable} h-full`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
