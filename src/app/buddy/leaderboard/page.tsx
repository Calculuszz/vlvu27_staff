import type { Metadata } from "next";
import { SoonPage } from "../soon";

export const metadata: Metadata = { title: "อันดับ | Vid Luv Vid U" };

export default function LeaderboardPage() {
  return <SoonPage page="/buddy/leaderboard" name="อันดับ" />;
}
