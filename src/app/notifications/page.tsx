import type { Metadata } from "next";
import { Arriving } from "@/components/arriving";
import { MainPage } from "@/components/ui";
import { listNotifications } from "@/lib/notifications/list";
import { requireStaff } from "@/lib/staff/current";
import { createClient } from "@/lib/supabase/server";
import { NotificationList } from "./list";

export const metadata: Metadata = { title: "แจ้งเตือน | Vid Luv Vid U" };

async function Notifications() {
  await requireStaff("/notifications");
  return (
    <NotificationList
      initial={await listNotifications(await createClient())}
      loadedAt={new Date().toISOString()}
    />
  );
}

export default function NotificationsPage() {
  return (
    <MainPage title={<h1>แจ้งเตือน</h1>}>
      <Arriving>
        <Notifications />
      </Arriving>
    </MainPage>
  );
}
