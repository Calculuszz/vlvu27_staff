import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SystemLink, type Better } from "./system-link";

const push = vi.fn();
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push }),
}));

function open() {
  let answer!: (better: Better) => void;
  let fail!: () => void;
  const better = new Promise<Better>((resolve, reject) => {
    answer = resolve;
    fail = () => reject(new Error("down"));
  });
  render(
    <SystemLink href="/buddy" better={better} className="">
      Buddy
    </SystemLink>,
  );
  return { answer, fail, link: screen.getByRole("link") };
}

beforeEach(() => {
  vi.useFakeTimers();
  push.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  delete document.documentElement.dataset.buddy;
});

test("a press before the answer waits for the right page", async () => {
  const { answer, link } = open();
  fireEvent.click(link);
  fireEvent.click(link);
  expect(push).not.toHaveBeenCalled();
  await act(async () => answer({ href: "/buddy/setup" }));
  expect(push.mock.calls).toEqual([["/buddy/setup"]]);
  expect(link).toHaveAttribute("href", "/buddy/setup");
});

test("what the page is going to be is known before it opens", async () => {
  const { answer, link } = open();
  await act(async () => answer({ opens: "waiting" }));
  expect(document.documentElement.dataset.buddy).toBe("waiting");
  expect(link).toHaveAttribute("href", "/buddy");
});

test("a press does not wait forever", async () => {
  const slow = open();
  fireEvent.click(slow.link);
  await act(() => vi.advanceTimersByTimeAsync(1_000));
  expect(push.mock.calls).toEqual([["/buddy"]]);
});

test("a press still opens the page when the answer fails", async () => {
  const { fail, link } = open();
  fireEvent.click(link);
  await act(async () => fail());
  expect(push.mock.calls).toEqual([["/buddy"]]);
});
