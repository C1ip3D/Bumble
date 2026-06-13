import type { Metadata } from "next";
import { Nunito, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ConnectionProvider } from "@/lib/connection/provider";
import { AppHeader } from "@/components/app-header";
import { Toaster } from "@/components/ui/sonner";

const nunito = Nunito({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BrailleKeys — Learn braille, one dot at a time",
  description:
    "A Duolingo-style course for learning braille with a connected braille keyboard, built for blind and sighted learners alike.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ConnectionProvider>
          <AppHeader />
          <main className="flex-1">{children}</main>
          <Toaster position="top-center" />
        </ConnectionProvider>
      </body>
    </html>
  );
}
