import type { Metadata } from "next";
import { Instrument_Serif, Manrope } from "next/font/google";

import { ToastProvider } from "@/components/toast";

import "./globals.css";

const sans = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Request Desk — request workflow",
  description:
    "A single-screen request workflow with role-based access and backend-enforced status transitions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen overflow-x-hidden bg-paper font-sans text-ink-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
