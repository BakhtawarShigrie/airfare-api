import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Airfare Masters — Live Flight Booking & Ticketing Portal",
  description:
    "Live Flight Search, Branded Fares, Ancillaries, PNR Management & Electronic Ticketing Console",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}