import "./globals.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import { Providers } from "./providers";

const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-mono" });
// Geist has no Hangul. The browser only fetches the slices of this font a page uses.
const kr = IBM_Plex_Sans_KR({ weight: ["400", "500", "600"], preload: false, display: "swap", variable: "--font-kr" });

export const metadata: Metadata = {
  title: "Jjan 짠: savings circles on GIWA",
  description: "Save with friends. The contract holds the pot and pays each friend in an order nobody can change. Test network only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // next-themes sets data-theme on <html> before paint, which the server can't
    // predict, so suppressHydrationWarning keeps React from flagging that diff.
    <html lang="en" className={`${geist.variable} ${mono.variable} ${kr.variable}`} suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
