import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Sheet } from "./sheet";

const onClose = vi.fn();

function open(locked = false) {
  render(
    <Sheet title="Pick one" locked={locked} onClose={onClose}>
      <input aria-label="Name" />
    </Sheet>,
  );
  const sheet = screen.getByRole("dialog");
  Object.defineProperty(sheet, "offsetHeight", { value: 400 });
  return sheet;
}

/** Moves one finger down from the title, through these distances. */
function drag(sheet: Element, distances: number[], ms = 100) {
  const touch = (type: "touchStart" | "touchMove", y: number, at: number) => {
    const event = createEvent[type](sheet, {
      touches: [{ clientX: 100, clientY: 300 + y }],
    });
    Object.defineProperty(event, "timeStamp", { value: at });
    fireEvent(sheet, event);
  };
  touch("touchStart", 0, 0);
  // The first one only tells which way it goes.
  touch("touchMove", 10, ms);
  distances.forEach((y, index) => touch("touchMove", 10 + y, ms * (index + 2)));
}
const letGo = (sheet: Element) => {
  fireEvent.touchEnd(sheet);
  act(() => vi.advanceTimersByTime(300));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("innerWidth", 390);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  onClose.mockReset();
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a sheet follows the finger, and goes back when it was not far", () => {
  const sheet = open();
  drag(sheet, [40, 80]);
  expect(sheet.style.translate).toMatch(/ 80px$/);
  expect(sheet.style.getPropertyValue("--shown")).toBe("0.8");
  letGo(sheet);
  expect(sheet.style.translate).toBe("");
  expect(onClose).not.toHaveBeenCalled();
});

test("pulling it far closes it", () => {
  const sheet = open();
  drag(sheet, [100, 180]);
  letGo(sheet);
  expect(onClose).toHaveBeenCalledOnce();
});

test("a quick flick closes it too", () => {
  const sheet = open();
  drag(sheet, [40], 16);
  letGo(sheet);
  expect(onClose).toHaveBeenCalledOnce();
});

test("it cannot be closed while something is being sent", () => {
  const sheet = open(true);
  drag(sheet, [100, 380]);
  letGo(sheet);
  expect(sheet.style.translate).toBe("");
  expect(onClose).not.toHaveBeenCalled();
});

test("it stays when the finger starts in a box to write in", () => {
  const sheet = open();
  drag(screen.getByRole("textbox"), [100, 380]);
  letGo(sheet);
  expect(sheet.style.translate).toBe("");
  expect(onClose).not.toHaveBeenCalled();
});
