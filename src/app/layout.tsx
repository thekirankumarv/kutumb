import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-display" });
const body = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-mono" });

const url = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kutumb-family.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Kutumb · Family tree for every generation", template: "%s · Kutumb" },
  description:
    "Build your family tree together. Each family branch lives in its owner’s Google Drive, relations are named in Hindi and English, and nobody can change a branch they don’t own.",
  openGraph: { type: "website", siteName: "Kutumb", url, images: ["/og.png"] },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  applicationName: "Kutumb",
  appleWebApp: { title: "Kutumb", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf0f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0d111c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
