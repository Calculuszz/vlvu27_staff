import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FirstToday, firstToday, forgetToday } from "./first-today";

const { dataset } = document.documentElement;
const isOn = () => "firstToday" in dataset;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime("2027-01-10T09:00:00");
  localStorage.clear();
  history.replaceState(null, "", "/");
});
afterEach(() => {
  vi.useRealTimers();
  delete dataset.firstToday;
});

test("the stickers go on once a day", () => {
  const first = render(<FirstToday />);
  expect(isOn()).toBe(true);
  act(() => vi.advanceTimersByTime(4_000));
  expect(isOn()).toBe(false);
  first.unmount();

  render(<FirstToday />).unmount();
  expect(isOn()).toBe(false);

  vi.setSystemTime("2027-01-11T09:00:00");
  render(<FirstToday />);
  expect(isOn()).toBe(true);
});

test("before the page is painted it is only decided on the front page", () => {
  const run = () => new Function(firstToday)();
  history.replaceState(null, "", "/buddy");
  run();
  expect(isOn()).toBe(false);
  expect(localStorage).toHaveLength(0);

  history.replaceState(null, "", "/");
  run();
  expect(isOn()).toBe(true);
  // The page then only takes it away again.
  render(<FirstToday />);
  expect(isOn()).toBe(true);
  act(() => vi.advanceTimersByTime(4_000));
  expect(isOn()).toBe(false);
});

test("signing out leaves nothing behind", () => {
  render(<FirstToday />);
  forgetToday();
  expect(localStorage).toHaveLength(0);
});
