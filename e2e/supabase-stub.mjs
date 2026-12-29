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

const answers = {
  claim_staff: (user) => user !== "guest",
  my_support_duty: () => [],
  my_deletion_duty: () => [],
  my_staff_info: (user) =>
    user === "guest"
      ? []
      : [{ ...person, roles: user === "admin" ? allRoles : [] }],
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
