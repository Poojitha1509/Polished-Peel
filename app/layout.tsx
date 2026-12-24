import type { Metadata } from "next";
import { Figtree, Fredoka } from "next/font/google";
import "./globals.css";

const display = Fredoka({ subsets: ["latin"], variable: "--display" });
const body = Figtree({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  title: "The Shoe Must Go On",
  description: "Two polishers and twelve workflow primitives shine one pair of shoes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
