import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getDeletionDuty } from "@/lib/deletion/data";
import { DeletionLink } from "./link";

vi.mock("@/lib/deletion/data", () => ({ getDeletionDuty: vi.fn() }));

test.each(["approver", "admin"] as const)(
  "the %s sees the link, also when nothing waits",
  async (duty) => {
    vi.mocked(getDeletionDuty).mockResolvedValue({ duty, todo: 0 });
    render(await DeletionLink());
    expect(screen.getByRole("link", { name: "ลบข้อมูล" })).toHaveAttribute(
      "href",
      "/admin/deletion",
    );
  },
);

test("nobody else sees it", async () => {
  vi.mocked(getDeletionDuty).mockResolvedValue(null);
  const { container } = render(await DeletionLink());
  expect(container).toBeEmptyDOMElement();
});
