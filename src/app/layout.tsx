import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { StudioProvider } from "@/components/studio-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HookPulse",
  description: "Outbound webhook inspector, circuit breaker, and replay studio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <StudioProvider>
          <Suspense fallback={<div className="min-h-full" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </StudioProvider>
      </body>
    </html>
  );
}
