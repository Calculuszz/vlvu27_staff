import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "ภารกิจ | Vid Luv Vid U" };

export default function MissionsPage() {
  return <SoonPage page="/buddy/missions" name="ภารกิจ" />;
}
