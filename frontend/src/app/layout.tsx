import type { Metadata, Viewport } from "next";
import { Geist, Noto_Sans_Bengali } from "next/font/google";
import { words } from "@/data/words";
import "./globals.css";

// English font from the template
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Bangla font from the template (used when the AI chat or text is in Bangla)
const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
  weight: ["400", "500", "600"],
});

// The name and description shown in the browser tab and link previews
export const metadata: Metadata = {
  title: words.appName,
  description: words.appTagline,
};

// Phone screen settings: colour of the phone's top bar, no zooming in by accident
export const viewport: Viewport = {
  themeColor: "#fbfaf8",
  width: "device-width",
  initialScale: 1,
};

// The frame around every page: fonts, and a phone-width column in the middle.
// While the doctor list is showing (it marks the page "wide-page"), tablets and computers use the whole width.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${notoBengali.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <div className="mx-auto min-h-dvh w-full max-w-md bg-page md:[.wide-page_&]:max-w-none md:[.wide-page_&]:bg-transparent">{children}</div>
      </body>
    </html>
  );
}
