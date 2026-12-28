import type { Metadata } from "next";
import Link from "next/link";
import { StateScreen } from "@/components/state-screen";
import { mainButton } from "@/components/ui";

export const metadata: Metadata = { title: "ไม่พบหน้านี้ | Vid Luv Vid U" };

export default function NotFound() {
  return (
    <StateScreen
      picture="lost"
      title="ปั่นมาผิดทาง"
      actions={
        <Link href="/" className={`${mainButton} w-full`}>
          กลับไปหน้า Overview
        </Link>
      }
    >
      ลิงก์อาจพิมพ์ไม่ครบ หรือหน้านี้ถูกลบไปแล้ว
    </StateScreen>
  );
}
