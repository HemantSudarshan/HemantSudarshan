import type { Metadata, Viewport } from "next";
import { Geist_Mono, Instrument_Sans, Inter, Inter_Tight } from "next/font/google";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const interTight = Inter_Tight({
  variable: "--font-tight",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Hemant Sudarshan | Applied AI Engineer",
  description:
    "Applied AI Engineer at Dhumi Technologies. Full-stack web applications with AI inside, fine-tuned open models, and agents shipped to production on Azure and AWS.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Hemant Sudarshan | Applied AI Engineer",
    description: "Learn fast. Adapt to uncertainty. Ship.",
    url: "/",
    siteName: "Hemant Sudarshan",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Hemant Sudarshan | Applied AI Engineer",
    description: "Learn fast. Adapt to uncertainty. Ship.",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrument.variable} ${inter.variable} ${interTight.variable} ${geistMono.variable}`}>
      <head>
        <noscript>
          <style>{"[data-split]{visibility:visible!important}"}</style>
        </noscript>
      </head>
      <body className="min-h-svh bg-white text-ink antialiased">
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
