import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "blockdesk — Multi-Market Order-Flow & SMC Terminal",
  description: "Dense dark chart-first trading workstation with causal SMC and hard risk governance.",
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
