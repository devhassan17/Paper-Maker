import type { Metadata } from "next";
import {
  Crimson_Pro,
  Noto_Nastaliq_Urdu,
  Plus_Jakarta_Sans,
} from "next/font/google";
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

export const metadata: Metadata = {
  title: "BISE Paper Maker — AI Test Generator for 9th, 10th & Board Exams",
  description:
    "Create authentic BISE Lahore & Punjab Board exam papers for 9th, 10th, 11th, 12th and other classes in English, Urdu, or Bilingual medium with Gemini AI and instant PDF export.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full ${plusJakarta.variable} ${crimsonPro.variable} ${notoNastaliq.variable}`}
    >
        <body className="h-full bg-slate-100 text-slate-900 antialiased lg:overflow-hidden">
          {children}
        </body>
    </html>
  );
}
