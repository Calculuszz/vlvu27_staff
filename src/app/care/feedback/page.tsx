import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../ui";
import { FeedbackForm } from "./form";

export const metadata: Metadata = { title: "ความเห็นนิรนาม | Vid Luv Vid U" };

async function Feedback() {
  await requireStaff("/care/feedback");
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อส่งความเห็น เราใช้แค่เช็กว่าเป็น Staff ไม่เก็บว่าใครส่ง
      </Notice>
    );
  }

  // Fetched now and not when sending, so nothing ties this account to a message.
  const { data: pass, error } = await supabase.rpc("feedback_pass");
  if (error) throw new Error(`feedback_pass failed: ${error.code}`);
  return <FeedbackForm pass={pass} />;
}

export default function FeedbackPage() {
  return (
    <CarePage title="ความเห็นนิรนาม">
      <Suspense fallback={<Loading />}>
        <Feedback />
      </Suspense>
    </CarePage>
  );
}
