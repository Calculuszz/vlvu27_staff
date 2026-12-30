import { TabBar } from "@/components/tab-bar";

/** For the tour, which is not at the address of the page that it shows. */
export const buddyTabsAt = (at?: string) => (
  <TabBar
    at={at}
    label="เมนู Buddy&Budder"
    tabs={[
      {
        href: "/buddy",
        label: "หน้าแรก",
        picture: { src: "/heart.png", width: 220, height: 207 },
      },
      {
        href: "/buddy/messages",
        label: "ข้อความ",
        picture: { src: "/envelope.png", width: 760, height: 538 },
      },
      {
        href: "/buddy/missions",
        label: "ภารกิจ",
        picture: { src: "/cassette.png", width: 760, height: 487 },
      },
      {
        href: "/buddy/leaderboard",
        label: "อันดับ",
        picture: { src: "/star.png", width: 220, height: 218 },
      },
    ]}
  />
);

/** The menu at the bottom of every Buddy&Budder page. */
export const buddyTabs = buddyTabsAt();
