import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const ibmPlex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06070a",
};

export const metadata: Metadata = {
  title: "blockdesk — Bloomberg-Style Multi-Market Terminal",
  description: "High-density order-flow, SMC, options Greeks, mutual funds, and risk governance workstation with <GO> command bar.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "blockdesk — Order-Flow & SMC Terminal",
    description: "Multi-market analytics workstation for NSE, US equities/ETFs/options, and Crypto.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ibmPlex.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased bg-canvas text-fg">
        {children}
      </body>
    </html>
  );
}
