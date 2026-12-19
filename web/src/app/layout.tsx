import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const ibmPlex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06080d",
};

export const metadata: Metadata = {
  title: "blockdesk — Multi-Market Order-Flow & SMC Terminal",
  description: "Precision chart-first trading workstation with causal SMC, 122 strategy playbooks, and hard risk governance.",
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
      <body className="font-sans antialiased bg-canvas text-fg selection:bg-buy/25">
        {children}
      </body>
    </html>
  );
}
