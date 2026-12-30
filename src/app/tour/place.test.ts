import { expect, test } from "vitest";
import { type Box, placeAround } from "./place";

const phone = { width: 390, height: 844 };
const box = (
  left: number,
  top: number,
  width: number,
  height: number,
): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

test("the card is under a target at the top and above one at the bottom", () => {
  const above = placeAround(box(16, 134, 358, 256), { room: 4 }, phone, 165);
  expect(above.card).toBeGreaterThan(134 + 256);
  const tab = placeAround(
    box(100, 764, 95, 74),
    { room: 0, tap: true },
    phone,
    165,
  );
  expect(tab.card + 165).toBeLessThan(764);
  expect(tab.hand.points).toBe("down");
});

test("the hand turns around where it would leave the screen", () => {
  const send = (width: number) =>
    placeAround(
      box(316, 674, 60, 58),
      { room: 2, tap: true },
      { width, height: 844 },
      165,
    ).hand.mirrored;
  expect(send(390)).toBe(true);
  expect(send(1280)).toBe(false);
});

test("the way out moves away from a target in its corner", () => {
  const { skip } = placeAround(box(310, 6, 62, 76), { room: 8 }, phone, 165);
  expect(skip.atEnd).toBe(true);
});

test.each([320, 390, 1280])("the card always fits, %i wide", (width) => {
  const height = width === 320 ? 568 : 844;
  for (const top of [0, 200, 300, 480]) {
    const { card } = placeAround(
      box(16, top, 280, 90),
      { room: 4, tap: true },
      { width, height },
      180,
    );
    expect(card).toBeGreaterThanOrEqual(0);
    expect(card + 180).toBeLessThanOrEqual(height);
  }
});
