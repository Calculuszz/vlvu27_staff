import { beforeEach, expect, test, vi } from "vitest";
import { exportParticipation } from "@/lib/participation/data";
import { hasRole } from "@/lib/staff/roles";
import { GET } from "./route";

vi.mock("@/lib/participation/data", () => ({ exportParticipation: vi.fn() }));
vi.mock("@/lib/staff/roles", () => ({ hasRole: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

beforeEach(() => {
  vi.mocked(exportParticipation).mockReset().mockResolvedValue([]);
  vi.mocked(hasRole).mockReset().mockResolvedValue(true);
});

test("someone without the role gets nothing, and nothing is recorded", async () => {
  vi.mocked(hasRole).mockResolvedValue(false);
  const response = await GET();
  expect(hasRole).toHaveBeenCalledWith("buddy_admin", expect.any(String));
  expect(response.status).toBe(403);
  expect(response.headers.has("Content-Disposition")).toBe(false);
  expect(exportParticipation).not.toHaveBeenCalled();
});

test("an admin gets a file that is not kept anywhere on the way", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
  expect(response.headers.get("Content-Disposition")).toMatch(
    /^attachment; filename="participation-\d{4}-\d\d-\d\d\.csv"$/,
  );
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  const start = new Uint8Array(await response.arrayBuffer()).slice(0, 3);
  expect([...start]).toEqual([0xef, 0xbb, 0xbf]);
});

test("says so when the file cannot be made", async () => {
  vi.mocked(exportParticipation).mockRejectedValue(new Error("no"));
  const response = await GET();
  expect(response.status).toBe(500);
  expect(await response.text()).toContain("ลองอีกครั้ง");
});
