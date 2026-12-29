import type { Metadata } from "next";
import { SoonPage } from "./soon";

export const metadata: Metadata = { title: "หน้าแรก | Vid Luv Vid U" };

export default function BuddyHomePage() {
  return <SoonPage page="/buddy" name="หน้าแรก" />;
}
