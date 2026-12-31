import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { noteOpening, Opening } from "./opening";

let still = false;
const nameOf = (id: string) =>
  document.getElementById(id)!.style.viewTransitionName;
const link = (href: string) =>
  document.querySelector<HTMLAnchorElement>(`a[href="${href}"]`)!;

function show(html: string) {
  const old = document.createElement("div");
  old.innerHTML = html;
  document.body.append(old);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
  // Nothing has a size in jsdom.
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    top: 100,
    bottom: 200,
  } as DOMRect);
  history.replaceState(null, "", "/buddy");
});
afterEach(() => {
  still = false;
  vi.runAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
  delete document.documentElement.dataset.going;
});

test("a card and the page it opens are one thing for a moment", () => {
  show('<a id="card" data-card href="/buddy/partner"></a>');
  expect(noteOpening(link("/buddy/partner"), "forward")).toBe(true);
  expect(nameOf("card")).toBe("opening");

  document.body.innerHTML = "";
  history.replaceState(null, "", "/buddy/partner");
  show('<div id="page" data-page></div>');
  render(<Opening />);
  expect(nameOf("page")).toBe("opening");
  vi.runAllTimers();
  expect(nameOf("page")).toBe("");
});

test("going back, the page goes into the card it came from", () => {
  history.replaceState(null, "", "/buddy/partner?as=buddy");
  show('<div id="page" data-page><a href="/buddy"></a></div>');
  expect(noteOpening(link("/buddy"), "back")).toBe(false);
  expect(nameOf("page")).toBe("opening");

  document.body.innerHTML = "";
  history.replaceState(null, "", "/buddy");
  show(
    '<div data-page><a id="other" data-card href="/buddy/missions"></a><section id="card" data-card><a href="/buddy/partner?as=buddy"></a></section></div>',
  );
  render(<Opening />);
  expect(nameOf("card")).toBe("opening");
  expect(nameOf("other")).toBe("");
  expect(document.documentElement.dataset.going).toBe("shut");
});

test("other links, and people who want less motion, get an ordinary page", () => {
  show('<a id="plain" href="/news"></a><a id="card" data-card href="/x"></a>');
  expect(noteOpening(link("/news"), "forward")).toBe(false);
  still = true;
  expect(noteOpening(link("/x"), "forward")).toBe(false);
  expect(nameOf("card")).toBe("");
});
