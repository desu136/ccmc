import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cafeteria Meal Management",
  description: "Cafeteria contract and meal eligibility management system",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f6f4ef] text-stone-900 antialiased selection:bg-emerald-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
