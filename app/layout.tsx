import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from '@vercel/analytics/next';
import "./globals.css";
import SiteMove from "@/components/SiteMove";

// Both families are files in app/fonts, so a build fetches nothing.
// Source Sans 3 is the text face. Droid Serif is for titles and the score.
const sourceSans = localFont({
  src: "./fonts/SourceSans3-Variable.woff2",
  variable: "--font-sans",
  weight: "200 900",
  display: "swap",
});
const droidSerif = localFont({
  src: [
    { path: "./fonts/DroidSerif-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/DroidSerif-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Morikit · Morimens team builder",
  description:
    "Build Morimens teams from the characters you own, with wheel, covenant and posse recommendations. Unofficial fan tool.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sourceSans.variable} ${droidSerif.variable}`}>
      <body className="antialiased">
        <SiteMove />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
