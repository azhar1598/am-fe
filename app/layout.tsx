import type { Metadata } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";

import "./podverdict.css";

const editorial = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--pv-serif",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--pv-sans",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--pv-mono",
});

export const metadata: Metadata = {
  title: {
    default: "PodVerdict — Evidence Before Attention",
    template: "%s | PodVerdict",
  },
  description:
    "Get podcast/video details from a YouTube link before you invest listening time.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${editorial.variable} ${sans.variable} ${mono.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
