type Screen = "home" | "buddy" | "chat" | "mission" | "care";

export type Step = {
  screen: Screen;
  /**
   * What the light falls on, found in the page as it is: the pages do not know
   * about the tour. With several, on all of them together.
   */
  target: string;
  /** Between the target and the edge of the light. */
  room: number;
  title: string;
  text: string;
  /** The visitor goes on by pressing the target, and not a button. */
  tap?: boolean;
  /**
   * Where to scroll a target that can be below the screen: until all of it is
   * there, or until it is at the top, for one that is about as high.
   */
  scroll?: "end" | "start";
  /** How far the chat and the mission have come. */
  draft?: true;
  sent?: true;
  done?: true;
};

export const steps: Step[] = [
  {
    screen: "home",
    target: 'section[aria-label="กิจกรรม onsite"]',
    room: 4,
    title: "เพจเจอร์บอกนัดครั้งหน้า",
    text: "กดที่จอเพื่ออ่านรายละเอียด",
  },
  {
    screen: "home",
    target: "header button[aria-expanded]",
    room: 8,
    title: "รูปนี้คือโปรไฟล์คุณ",
    text: "ดูแจ้งเตือน แก้ชื่อในวงการ หรือดูวิธีใช้อีกรอบ",
  },
  {
    screen: "home",
    target: 'a[href="/buddy"]',
    room: 2,
    title: "ไปหาคู่ของคุณกัน",
    text: "แตะตั๋ว Buddy&Budder",
    tap: true,
    scroll: "end",
  },
  {
    screen: "buddy",
    target: 'a[href^="/buddy/partner"]',
    room: 4,
    title: "นี่คือคู่ลับของคุณ",
    text: "ตัวจริงเป็นใคร รอลุ้นวันเฉลย",
  },
  {
    screen: "buddy",
    target: 'nav a[href="/buddy/messages"]',
    room: 0,
    title: "ลองทักคู่ดู",
    text: "แตะข้อความ",
    tap: true,
  },
  {
    screen: "chat",
    target: '[aria-label="คำถามชวนคุย"] button:nth-child(2)',
    room: 2,
    title: "ไม่รู้จะเริ่มยังไง",
    text: "แตะคำถามชวนคุยข้อนี้",
    tap: true,
  },
  {
    screen: "chat",
    target: 'button[type="submit"]',
    room: 2,
    title: "คำถามอยู่ในช่องพิมพ์แล้ว",
    text: "แตะส่งได้เลย",
    tap: true,
    draft: true,
  },
  {
    screen: "chat",
    target: 'a[href="/buddy/missions"]',
    room: 0,
    title: "ส่งแล้ว ง่ายแค่นี้เลย",
    text: "ต่อไปแตะภารกิจ",
    tap: true,
    sent: true,
  },
  {
    screen: "mission",
    target: 'main button[type="button"]',
    room: 4,
    title: "ทำเสร็จแล้วกดตรงนี้",
    text: "คู่ของคุณกดแล้ว เหลือแค่คุณ",
    tap: true,
    scroll: "end",
  },
  {
    screen: "mission",
    target: 'main [class*="surface-paper-sun"]',
    room: 2,
    title: "ครบสองคน ได้คะแนนเลย",
    text: "ถ้ากดแค่คนเดียวจะไม่ได้คะแนน",
    scroll: "end",
    done: true,
  },
  {
    screen: "home",
    target: 'a[href="/care"]',
    room: 2,
    title: "วันไหนเหนื่อย มาที่นี่",
    text: "แตะตั๋ว Mental Health",
    tap: true,
    scroll: "end",
  },
  {
    screen: "care",
    target: "main > ul > li:nth-child(-n+3)",
    room: 4,
    title: "เลือกแบบที่คุณสบายใจ",
    text: "เช็กใจ คุยกับ HR หรือบอกปัญหาแบบไม่ลงชื่อ",
    scroll: "start",
  },
];
