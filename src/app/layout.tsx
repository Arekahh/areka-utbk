import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Font di-host sendiri lewat paket @fontsource-variable: build tidak bergantung pada Google Fonts.
const sora = localFont({
  src: "../../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2",
  variable: "--font-sora",
  weight: "100 800",
  display: "swap",
});

const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Areka UTBK Intelligence",
  description: "Pusat kendali persiapan UTBK 2027: lacak tryout, temukan kelemahan, tentukan belajar berikutnya.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${sora.variable} ${jakarta.variable}`}>
      <body className="min-h-screen font-body antialiased">{children}</body>
    </html>
  );
}
