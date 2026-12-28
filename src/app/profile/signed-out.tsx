import { Notice } from "@/components/ui";

export function SignedOut() {
  return (
    <Notice
      title="ยังไม่ได้เข้าสู่ระบบ"
      main={{ href: "/", label: "กลับไปหน้า Overview" }}
    >
      เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อดูโปรไฟล์ของคุณ
    </Notice>
  );
}
