// Stands in for Supabase, so browser tests can open the pages behind the login
// without a database. It believes whatever name is in the access token.
import { createServer } from "node:http";

const person = {
  student_id: "6800000001",
  email: null,
  full_name: "Test Person",
  nickname: "Test",
  department: "Workshop",
  faculty: null,
  major: null,
  year: 2,
  favorite_foods: null,
};

const day = 24 * 60 * 60 * 1000;
const at = (days) => new Date(Date.now() + days * day);
const announcement = {
  body: "เตรียมบัตรประจำตัวและน้ำดื่ม",
  starts_at: null,
  previous_starts_at: null,
  place: "",
  previous_place: null,
  picture: null,
  changed_at: null,
  cancelled: false,
  cancel_reason: null,
  upcoming: false,
  news_at: at(-1).toISOString(),
};
const event = {
  ...announcement,
  kind: "event",
  title: "ประชุมสามัญ",
  starts_at: at(7).toISOString(),
  place: "หอประชุม",
};
const announcements = [
  {
    ...event,
    id: "00000000-0000-4000-8000-000000000001",
    previous_starts_at: at(6.9).toISOString(),
    changed_at: at(-0.1).toISOString(),
    upcoming: true,
  },
  {
    ...announcement,
    id: "00000000-0000-4000-8000-000000000002",
    kind: "news",
    title: "Mood Check รอบใหม่เปิดแล้ว",
  },
  {
    ...event,
    id: "00000000-0000-4000-8000-000000000003",
    title: "ซ้อมใหญ่",
    cancelled: true,
    cancel_reason: "ฝนตกหนัก",
  },
];

const clips = [
  { caption: "ชื่อคลิปจากทีม" },
  { caption: "a".repeat(100), failed_at: at(0) },
  { caption: "One that is hidden", hidden: true },
].map((more, n) => ({
  id: `20000000-0000-4000-8000-00000000000${n + 1}`,
  video_id: `700000000000000000${n + 1}`,
  hidden: false,
  failed_at: null,
  ...more,
}));

const chat = "00000000-0000-4000-8000-000000000001";
const message = (n, more) => ({
  id: `10000000-0000-4000-8000-00000000000${n}`,
  body: "Hello",
  sent_at: `2026-12-01T05:0${n}:00+00:00`,
  is_mine: false,
  status: "shown",
  ...more,
});

// As in the design, with two aliases as long as they can be.
const ranking = [
  [1, "เดินสายไฟ", "หลอดทดลอง", 45],
  [1, "เทปหน้า B", "ปากกาหมุนเทป", 45],
  [3, "ลูกอมฮอลล์", "น้ำแข็งใส", 30],
  [4, "นักซิ่งสะพานลอย", "เจ้าหญิงเทปยืด", 25],
  [4, "ทาร์ตไข่", "ไอติมกะทิ", 25],
  [4, "สมุดเลคเชอร์", "ดินสอกด", 25],
  [7, "รถไฟฟ้า", "เรือด่วน", 10],
  [7, "หมวกกันน็อก", "ร่มพับ", 10],
  [7, "แว่นหนา", "รองเท้าแตะ", 10],
  [7, "W".repeat(20), "M".repeat(20), 10],
].map(([rank, buddy_alias, budder_alias, score]) => ({
  rank,
  buddy_alias,
  budder_alias,
  score,
}));
const partner = (more) => ({
  pair_id: chat,
  my_role: "buddy",
  state: "ready",
  alias: null,
  favorite_foods: null,
  photo: null,
  department: null,
  faculty: null,
  year: null,
  major: null,
  nickname: null,
  full_name: null,
  expectation: null,
  birthday: null,
  locked: [],
  reveal_at: null,
  ...more,
});
const partners = {
  paired: [
    partner({
      my_role: "budder",
      alias: "A".repeat(20),
      favorite_foods: `Tea, ${"y".repeat(36)}`,
      locked: ["department", "faculty", "full_name", "nickname", "year"],
      reveal_at: "2027-02-14T10:00:00+00:00",
    }),
    partner({ state: "not_joined" }),
  ],
  left: [partner({ state: "left" })],
  revealed: ["budder", "buddy"].map((my_role) =>
    partner({
      pair_id: my_role === "budder" ? chat : `${chat.slice(0, -1)}2`,
      my_role,
      alias: my_role === "budder" ? "A".repeat(20) : "Iced water",
      nickname: my_role === "budder" ? "Tonkhao" : "Phupha",
      full_name: "Test Person",
      department: "Workshop",
      reveal_at: "2026-12-01T10:00:00+00:00",
    }),
  ),
};
const report = (n, more) => ({
  id: `20000000-0000-4000-8000-00000000000${n}`,
  kind: "chat",
  body: "Hello",
  reason: "uncomfortable",
  details: null,
  reported_at: "2026-12-01T05:00:00+00:00",
  status: "waiting",
  ...more,
});

// One that waits, one that is open, one that was sent and one that is hidden.
const letters = [
  { signed_as: "Someone with a name", is_open: false, sent_at: at(0) },
  {
    signed_as: "Test partner",
    is_open: true,
    body: `First line\nhttps://example.com/${"a".repeat(200)}`,
  },
  { is_mine: true, signed_as: "Test alias", body: "Hello" },
  { status: "hidden", is_open: true },
].map((more, n) => ({
  id: `30000000-0000-4000-8000-00000000000${n + 1}`,
  pair_id: chat,
  my_role: "buddy",
  is_mine: false,
  signed_as: null,
  real_name: null,
  sent_at: "2026-12-01T05:00:00+00:00",
  is_open: null,
  status: "shown",
  body: null,
  ...more,
}));

const notifications = [
  { kind: "chat", id: chat, my_role: "buddy", new_messages: 2 },
  {
    kind: "mission",
    id: "20000000-0000-4000-8000-000000000001",
    title: `A mission ${"a".repeat(70)}`,
    week_no: 3,
  },
  { kind: "letter", id: letters[0].id, is_open: false },
  {
    kind: "letter",
    id: letters[1].id,
    is_open: true,
    is_unread: false,
    happened_at: at(-3).toISOString(),
  },
].map((more) => ({
  my_role: null,
  partner_alias: more.kind === "chat" ? "A".repeat(20) : null,
  title: null,
  week_no: null,
  new_messages: null,
  is_open: null,
  is_unread: true,
  happened_at: at(0).toISOString(),
  ...more,
}));

/** Who has opened which event, until the stub stops. */
const opened = new Set();

const answers = {
  leaderboard: () =>
    ranking.map((row, index) => ({
      ...row,
      published_at: "2027-01-13T12:00:00+00:00",
      my_role: index === 3 ? "buddy" : null,
    })),
  preview_leaderboard: () => ranking,
  announcements: () => announcements,
  get_announcement: (_user, { announcement_id }) =>
    announcements.filter(({ id }) => id === announcement_id),
  event_opened: (user, { event_id }) => opened.has(`${user} ${event_id}`),
  open_event: (user, { event_id }) => {
    const first = !opened.has(`${user} ${event_id}`);
    opened.add(`${user} ${event_id}`);
    return first;
  },
  list_announcements_admin: () => [
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind: "event",
      title: "ประชุมสามัญ",
      body: "",
      day: "2099-01-13",
      clock: "17:00",
      place: "หอประชุม",
      picture: null,
      published: true,
      cancelled: false,
    },
  ],
  claim_staff: (user) => user !== "guest",
  my_support_duty: () => [],
  my_deletion_duty: () => [],
  my_staff_info: (user) =>
    user === "guest"
      ? []
      : [{ ...person, roles: user === "admin" ? ["admin"] : [] }],
  // Only `asked` gets the Mood Check pop-up on the home page.
  current_survey: (user) =>
    user === "asked"
      ? [
          {
            id: "40000000-0000-4000-8000-000000000001",
            round: 1,
            closes_on: "2099-01-15",
            closes_at: "18:00:00",
            status: "open",
            questions: [
              {
                id: "mood",
                type: "image",
                prompt: "How are you?",
                required: true,
                options: [
                  { id: "low", label: "Low", image: "battery-1" },
                  { id: "high", label: "High", image: "battery-5" },
                ],
              },
            ],
            answered: false,
            remind: true,
            next_opens_on: null,
          },
        ]
      : [],
  survey_reminder_shown: () => null,
  submit_survey: () => null,
  my_support_request: () => [],
  support_is_ready: () => true,
  my_alias: (user) =>
    ["paired", "left", "alone", "revealed"].includes(user)
      ? "Test alias"
      : null,
  my_partner_profiles: (user) => partners[user] ?? [],
  partner_hints: () => [
    { number: 1, opens_on: "2027-01-06", state: "read", body: "Short" },
    {
      number: 2,
      opens_on: "2027-01-11",
      state: "read",
      body: "x".repeat(200),
    },
    { number: 3, opens_on: "2099-01-05", state: "locked", body: null },
    { number: 4, opens_on: "2099-01-12", state: "locked", body: null },
  ],
  my_hints: () => [
    { number: 1, body: "x".repeat(200), sent: true },
    { number: 2, body: "Umbrella", sent: false },
    { number: 3, body: null, sent: false },
    { number: 4, body: null, sent: false },
  ],
  my_chats: (user) =>
    [
      {
        id: chat,
        my_role: "buddy",
        partner_alias: "A partner with quite a long alias",
        state: "open",
      },
      {
        id: "00000000-0000-4000-8000-000000000002",
        my_role: "budder",
        partner_alias: null,
        state: "ended",
      },
    ].filter(
      ({ state }) => user !== "alone" && !(user === "left" && state === "open"),
    ),
  clips: () => clips.filter(({ hidden }) => !hidden),
  list_clips_admin: () => clips,
  clip_failed: () => null,
  send_message: () => null,
  // Newest first, as the database gives them.
  list_messages: () => [
    message(5, { body: null, status: "hidden" }),
    message(4, { body: `https://example.com/${"a".repeat(200)}` }),
    message(3, {
      body: "",
      clip_id: clips[1].id,
      clip_caption: "a".repeat(100),
    }),
    message(2, { body: "Look", is_mine: true, clip_id: clips[2].id }),
    message(1, { is_mine: true }),
  ],
  my_letters: () => letters.map((letter) => ({ ...letter, body: undefined })),
  read_letter: (_user, { letter_id }) =>
    letters.filter(({ id }) => id === letter_id),
  reveal_date: () => null,
  my_notifications: (user) => (user === "paired" ? notifications : []),
  // One that is read, one long one with a story, and two that were decided.
  list_reports: () => [
    report(1, { reported_at: new Date().toISOString() }),
    report(2, {
      body: `https://example.com/${"a".repeat(200)}`,
      reason: "other",
      details: "What the one who reported it added",
    }),
    report(3, { kind: "letter", reason: "private", status: "hidden" }),
    report(4, { reason: "other", status: "cleared" }),
  ],
  count_waiting_reports: () => 2,
  list_data_questions: () => [
    {
      id: "1",
      question: "Who reads this?",
      asked_on: "2027-01-05",
      answer: null,
      answered_on: null,
    },
  ],
  list_feedback: () => [
    {
      id: "00000000-0000-4000-8000-000000000001",
      message: "More water, please",
      category: "place",
      topic: null,
      status: "new",
    },
  ],
  my_buddy_profile: (user) =>
    user === "paired"
      ? [
          {
            alias: "Test alias",
            expectation: null,
            birthday: null,
            // In lines, as Postgres gives it.
            photo:
              "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9V\nXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSk\npKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAAIAAgDASIA\nAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEB\nAQAAAAAAAAAAAAAAAAAAAgT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwC4Bp3/\n2Q==",
          },
        ]
      : [],
  staff_departments: () => ["Workshop", "Stage"],
  list_staff: () => [
    { ...person, id: "1", active: true, signed_in: true },
    {
      ...person,
      id: "2",
      student_id: "6800000002",
      nickname: "Someone with quite a long nickname",
      department: null,
      active: false,
      signed_in: false,
    },
  ],
  list_pairs: () => [
    {
      id: "00000000-0000-4000-8000-000000000001",
      buddy_id: "1",
      budder_id: "2",
    },
  ],
  my_missions: () =>
    [
      { title: "A mission for this week", confirmed_by_partner: true },
      { title: `A special one ${"a".repeat(60)}`, kind: "special" },
      { title: "One that closed", week_no: 2, status: "closed" },
    ].map((more, n) => ({
      id: `20000000-0000-4000-8000-00000000000${n + 1}`,
      details: `1. Meet up\n2. https://example.com/${"a".repeat(200)}`,
      kind: "weekly",
      week_no: more.kind === "special" ? null : 3,
      starts_on: "2027-01-11",
      ends_on: "2027-01-17",
      status: "open",
      confirmed_by_me: false,
      confirmed_by_partner: false,
      done: false,
      points: more.kind === "special" ? 20 : 10,
      streak_points: 0,
      ...more,
    })),
  // Two rows of weeks: one that was missed, the latest still open.
  my_progress: () => {
    let total = 0;
    return [1, 2, 3, null, 4, 5, 6, 7, 8, 9, 10].map((week_no) => {
      const done = week_no !== 3 && week_no !== 10;
      const streak = week_no && week_no !== 1 && week_no !== 4;
      const points = !done ? 0 : !week_no ? 20 : streak ? 15 : 10;
      total += points;
      return {
        kind: week_no ? "weekly" : "special",
        week_no,
        is_open: week_no === 10,
        done,
        points,
        total,
      };
    });
  },
  next_mission: () => [{ week_no: 4, starts_on: "2027-01-18" }],
  pair_impact: () => ({ messages: 48, letters: 0, missions: 0, points: 25 }),
  list_missions_admin: () =>
    ["open", "scheduled", "draft", "closed"].map((status, index) => ({
      id: `00000000-0000-0000-0000-00000000000${index}`,
      title: "A mission with a title that is long enough for two lines",
      details: "Meet up",
      kind: "weekly",
      week_no: index + 1,
      starts_on: "2027-01-11",
      ends_on: "2027-01-17",
      status,
      confirmed: status === "open",
    })),
  // As in the design: 64 pairs, 9 of them without any mission.
  pair_participation: () =>
    [
      ["มะปราง", "ต้นข้าว", 2, 25],
      ["ภูมิ", "ใบเตย", 2, 45],
      ["นัท", "แพรว", 0, 0],
      ...Array.from({ length: 61 }, (_, n) =>
        n === 60
          ? ["W".repeat(20), "M".repeat(20), 0, 0]
          : [`Buddy ${n}`, `Budder ${n}`, ...(n < 7 ? [0, 0] : [1, 10])],
      ),
    ].map(([buddy, budder, missions_done, score], n) => ({
      id: String(n),
      buddy,
      buddy_department: "Workshop",
      buddy_state: "joined",
      budder,
      budder_department: "Stage",
      budder_state: n === 2 ? "waiting" : "joined",
      missions_done,
      missions_total: 3,
      score,
      last_week: missions_done || null,
      has_talked: n < 3,
      is_quiet: n > 60,
      last_visit: new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Bangkok",
      }).format(at(0)),
    })),
  week_participation: () =>
    [58, 51, 22].map((pairs, n) => ({
      week_no: n + 1,
      ends_on: `2027-01-${n === 0 ? "03" : 3 + n * 7}`,
      is_open: n === 2,
      pairs,
    })),
  export_participation: () => [
    {
      buddy: "มะปราง",
      buddy_department: "Workshop",
      budder: "ต้นข้าว",
      budder_department: null,
      signed_in: 2,
      missions_done: 2,
      missions_total: 3,
      score: 25,
      last_week: 2,
      has_talked: true,
    },
  ],
  list_staff_roles: () => [
    {
      id: "1",
      name: "Test",
      login: "6800000001",
      department: "Workshop",
      signed_in: true,
      roles: ["admin"],
    },
  ],
};

createServer(async (request, response) => {
  const reply = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  const { pathname } = new URL(request.url, "http://localhost");
  const token = request.headers.authorization?.split(".")[1];
  const user =
    token && JSON.parse(Buffer.from(token, "base64url").toString()).sub;

  if (pathname === "/") return reply(200, {});
  if (pathname === "/auth/v1/user" && user) {
    return reply(200, { id: user, email: `${user}@example.test` });
  }
  const answer = answers[pathname.replace("/rest/v1/rpc/", "")];
  if (answer && user) {
    let body = "";
    for await (const part of request) body += part;
    return reply(200, answer(user, JSON.parse(body || "{}")));
  }
  reply(404, { code: "PGRST202", message: "The stub does not know this" });
}).listen(54329, "127.0.0.1");
