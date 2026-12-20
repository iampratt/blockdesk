import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Host_Grotesk } from "next/font/google";
import "./globals.css";

const hostGrotesk = Host_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-host-grotesk",
  display: "swap",
});

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-atkinson-mono",
  display: "swap",
  adjustFontFallback: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e1014",
};

export const metadata: Metadata = {
  title: "blockdesk | Multi-Market Order-Flow & SMC Workstation",
  description:
    "High-speed chart-first trading workstation with causal SMC order blocks, 122 strategy playbooks, options Greeks, mutual funds, and risk governance.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "blockdesk | Order-Flow & SMC Workstation",
    description: "Multi-market analytics workstation for NSE, US equities, ETFs, options, and Crypto.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hostGrotesk.variable} ${atkinsonMono.variable} dark`}>
      <body className="font-sans antialiased bg-canvas text-fg">
        {children}
      </body>
    </html>
  );
}
