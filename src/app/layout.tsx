import type { Metadata, Viewport } from "next";
import {
  Crimson_Pro,
  Noto_Nastaliq_Urdu,
  Plus_Jakarta_Sans,
} from "next/font/google";
import PwaManager from "@/components/PwaManager";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const crimsonPro = Crimson_Pro({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const notoNastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urdu",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  applicationName: "BISE Paper Maker",
  title: "BISE Paper Maker — AI Test Generator for 9th, 10th & Board Exams",
  description:
    "Create authentic BISE Lahore & Punjab Board exam papers for 9th, 10th, 11th, 12th and other classes in English, Urdu, or Bilingual medium with Gemini AI and instant PDF export.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BISE Paper Maker",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${crimsonPro.variable} ${notoNastaliq.variable}`}
    >
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        {children}
        <PwaManager />
      </body>
    </html>
  );
}
