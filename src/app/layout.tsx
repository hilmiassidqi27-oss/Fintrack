import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "FinTrack — Keuangan Pribadi",
  description: "Catat pemasukan, pengeluaran, dan pantau keuangan pribadi.",
  manifest: "/manifest.webmanifest"
};
export const viewport: Viewport = { themeColor: "#F6F4F0", width: "device-width", initialScale: 1 };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="id" suppressHydrationWarning><body>{children}</body></html>;
}
