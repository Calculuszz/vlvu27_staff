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
const allRoles = ["buddy_admin", "care_admin", "system_admin"];

const chat = "00000000-0000-4000-8000-000000000001";
const message = (n, more) => ({
  id: `10000000-0000-4000-8000-00000000000${n}`,
  body: "Hello",
  sent_at: `2026-12-01T05:0${n}:00+00:00`,
  is_mine: false,
  status: "shown",
  ...more,
});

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

const answers = {
  claim_staff: (user) => user !== "guest",
  my_support_duty: () => [],
  my_deletion_duty: () => [],
  my_staff_info: (user) =>
    user === "guest"
      ? []
      : [{ ...person, roles: user === "admin" ? allRoles : [] }],
  my_alias: (user) => (user === "paired" ? "Test alias" : null),
  my_chats: () => [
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
  ],
  // Newest first, as the database gives them.
  list_messages: () => [
    message(3, { body: null, status: "hidden" }),
    message(2, { body: `https://example.com/${"a".repeat(200)}` }),
    message(1, { is_mine: true }),
  ],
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
  my_buddy_profile: () => [],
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
  pair_impact: () => ({ messages: 48, letters: 0, missions: 0, points: 25 }),
  list_staff_roles: () => [
    {
      id: "1",
      name: "Test",
      login: "6800000001",
      department: "Workshop",
      signed_in: true,
      roles: allRoles,
    },
  ],
};

createServer((request, response) => {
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
  if (answer && user) return reply(200, answer(user));
  reply(404, { code: "PGRST202", message: "The stub does not know this" });
}).listen(54329, "127.0.0.1");
