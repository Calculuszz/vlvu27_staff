import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PullToRefresh } from "./pull-to-refresh";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const page = document.documentElement;
/** Moves one finger down, or sideways, and lets go. */
function pull(on: Element, down: number, aside = 0) {
  const at = (part: number) => ({
    touches: [{ clientX: 100 + aside * part, clientY: 100 + down * part }],
  });
  fireEvent.touchStart(on, at(0));
  fireEvent.touchMove(on, at(0.5));
  fireEvent.touchMove(on, at(1));
  const held = page.dataset.pulling;
  fireEvent.touchEnd(on, { touches: [] });
  return held;
}

beforeEach(() => {
  vi.useFakeTimers();
  router.refresh.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  delete page.dataset.pulling;
});

const show = (main = <main>Words</main>) => {
  render(
    <>
      {main}
      <PullToRefresh />
    </>,
  );
  return screen.getByRole("main");
};

test("a long pull fetches the page again, and then lets it back up", async () => {
  const main = show();
  expect(pull(main, 250)).toBe("held");
  expect(router.refresh).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent("กำลังโหลดใหม่");
  // Not twice at once.
  pull(main, 250);
  expect(router.refresh).toHaveBeenCalledOnce();

  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(page.style.getPropertyValue("--pull")).toBe("0px");
  pull(main, 250);
  expect(router.refresh).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(1000));
});

test("a short pull, a scroll and a swipe do nothing", () => {
  const main = show();
  pull(main, 40);
  expect(page.style.getPropertyValue("--pull")).toBe("0px");
  delete page.dataset.pulling;
  expect(pull(main, -250)).toBeUndefined();
  expect(pull(main, 100, 250)).toBeUndefined();
  expect(router.refresh).not.toHaveBeenCalled();
});

test("the chat scrolls by itself, and a dialog is on top of the page", () => {
  const main = show(<main data-fixed>Words</main>);
  expect(pull(main, 250)).toBeUndefined();
  main.removeAttribute("data-fixed");
  const dialog = document.createElement("dialog");
  dialog.setAttribute("open", "");
  main.append(dialog);
  expect(pull(dialog, 250)).toBeUndefined();
  dialog.remove();
  expect(router.refresh).not.toHaveBeenCalled();
});
