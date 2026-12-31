import type { Metadata, Viewport } from "next";
import { Albert_Sans, Caprasimo } from "next/font/google";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";
import "./globals.css";

const display = Caprasimo({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--display" });
const body = Albert_Sans({ subsets: ["latin", "latin-ext"], variable: "--body" });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const description = "Tell half the story and let your friends guess the picture. A party game for 3 to 8 players, each on their own phone.";

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: `${SITE}: a game of pictures and hints`, template: `%s · ${SITE}` },
  description,
  openGraph: { siteName: SITE, type: "website", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17595a", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
