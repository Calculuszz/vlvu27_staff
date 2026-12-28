import {
  Berkshire_Swash,
  Niconne,
  Noto_Sans_Thai,
  Sriracha,
} from "next/font/google";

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

/** For the <html> of the layout and of the page that replaces it on an error. */
export const fonts = `${body.variable} ${head.variable} ${script.variable} ${hand.variable}`;
