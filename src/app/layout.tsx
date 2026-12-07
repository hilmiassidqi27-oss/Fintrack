import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "FinTrack — Keuangan Pribadi",
  description: "Catat pemasukan, pengeluaran, dan pantau keuangan pribadi.",
  manifest: "/manifest.webmanifest"
};
export const viewport: Viewport = { themeColor: "#16834b", width: "device-width", initialScale: 1 };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="id" suppressHydrationWarning><body>{children}</body></html>;
}
