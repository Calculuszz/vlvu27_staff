import type { Metadata } from "next";
import {
  Berkshire_Swash,
  Niconne,
  Noto_Sans_Thai,
  Sriracha,
} from "next/font/google";
import "./globals.css";

const body = Noto_Sans_Thai({
  variable: "--font-noto-sans-thai",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
});
const head = Berkshire_Swash({
  variable: "--font-berkshire-swash",
  subsets: ["latin"],
  weight: "400",
});
const script = Niconne({
  variable: "--font-niconne",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});
const hand = Sriracha({
  variable: "--font-sriracha",
  subsets: ["thai", "latin"],
  weight: "400",
  preload: false,
});

export const metadata: Metadata = {
  title: "Vid Luv Vid U",
  description: "เว็บสำหรับ Staff: Buddy–Budder และ Mental Health",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      data-system="main"
      className={`${body.variable} ${head.variable} ${script.variable} ${hand.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
