import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crisis & Health Interoperability Hub",
  description:
    "Unified public data & API bank for ABVC, SKDR, Pusat Krisis, and Emerging Infectious Disease Risk Mapping.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
