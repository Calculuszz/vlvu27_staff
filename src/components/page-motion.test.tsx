import { fireEvent, render, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { directionOf, PageMotion } from "./page-motion";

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

test("the parts of one page stay where they are", () => {
  const part = link("/buddy/messages/letters", true);
  part.closest("nav")!.dataset.parts = "";
  expect(directionOf(part, "/buddy/messages")).toBe("still");
});

test("a box that is still wrong shakes again", async () => {
  const { container } = render(
    <>
      <PageMotion />
      <form onSubmit={(event) => event.preventDefault()}>
        <input aria-invalid="true" />
        <input aria-invalid="false" />
      </form>
    </>,
  );
  const [wrong, right] = container.querySelectorAll("input");
  const changed: Element[] = [];
  const observer = new MutationObserver((records) =>
    changed.push(...records.map(({ target }) => target as Element)),
  );
  observer.observe(container, { subtree: true, attributeFilter: ["style"] });
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() => expect(changed).toContain(wrong));
  expect(changed).not.toContain(right);
  expect(wrong!.style.animation).toBe("");
  observer.disconnect();
});
