import { unstable_rethrow } from "next/navigation";
import { logger } from "@/lib/logger";
import { participationCsv } from "@/lib/participation/csv";
import { exportParticipation } from "@/lib/participation/data";
import { hasRole } from "@/lib/staff/roles";
import { today } from "@/lib/support/days";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const refuse = (status: number, text: string) =>
  new Response(text, {
    status,
    headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
  });

/** The participation of every pair as a CSV file. */
export async function GET() {
  try {
    // Seeing the page does not mean that someone may take the file, so this
    // checks again, and export_participation() once more.
    if (!(await hasRole("buddy_admin", "/buddy/admin/participation"))) {
      return refuse(403, "ไฟล์นี้สำหรับผู้ดูแล Buddy–Budder");
    }
    return new Response(participationCsv(await exportParticipation()), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="participation-${today()}.csv"`,
      },
    });
  } catch (error) {
    // Someone who is not signed in is sent to the login page.
    unstable_rethrow(error);
    logger.error("the participation file could not be made");
    return refuse(500, "สร้างไฟล์ไม่สำเร็จ กลับไปหน้าการเข้าร่วมแล้วลองอีกครั้ง");
  }
}
