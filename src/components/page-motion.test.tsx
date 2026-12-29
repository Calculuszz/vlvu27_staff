import { expect, test } from "vitest";
import { directionOf } from "./page-motion";

function link(href: string, inMenu = false) {
  document.body.innerHTML = inMenu
    ? `<nav aria-label="Menu"><a href="${href}"></a></nav>`
    : `<a href="${href}"></a>`;
  return document.querySelector("a")!;
}

test.each([
  ["/", "/buddy", "forward"],
  ["/buddy", "/buddy/partner", "forward"],
  ["/buddy/partner", "/buddy", "back"],
  ["/buddy", "/", "back"],
  ["/admin", "/buddy/admin/staff", "beside"],
])("from %s to %s goes %s", (from, to, direction) => {
  expect(directionOf(link(to), from)).toBe(direction);
});

test("the back button goes back, wherever it leads", () => {
  const back = link("/profile");
  back.dataset.back = "";
  expect(directionOf(back, "/buddy/setup")).toBe("back");
});

test("the pages of a menu are next to each other", () => {
  expect(directionOf(link("/buddy", true), "/buddy/missions")).toBe("beside");
});
