import type { Metadata } from "next";

import { SessionProvider } from "@/components/session";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: "Request Desk",
  description: "Role-based request workflow with backend-enforced status transitions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <SessionProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">{children}</main>
        </SessionProvider>
      </body>
    </html>
  );
}
