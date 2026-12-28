import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from '@vercel/analytics/next';
import "./globals.css";
import SiteMove from "@/components/SiteMove";
const geistSans = localFont({ src: "./fonts/GeistVF.woff", variable: "--font-geist-sans", weight: "100 900" });
const geistMono = localFont({ src: "./fonts/GeistMonoVF.woff", variable: "--font-geist-mono", weight: "100 900" });
export const metadata: Metadata = {
  title: "Morikit · Morimens team builder",
  description:
    "Build Morimens teams from the characters you own, with wheel, covenant and posse recommendations. Unofficial fan tool.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (<html lang="en"><body className={`${geistSans.variable} ${geistMono.variable} antialiased`}><SiteMove />{children}<Analytics /></body></html>);
}