import { act, render } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { forgetPoints, Rolling, RollingPoints } from "./rolling";

const strips = (box: HTMLElement) =>
  [...box.querySelectorAll<HTMLElement>("[data-passes]")].map(({ dataset }) =>
    dataset.passes?.replaceAll("\n", ""),
  );

test.each([
  [0, 15, [" 1", "0123456789012345".slice(-16)]],
  [25, 40, ["234", "5678901234567890"]],
  [35, 36, ["56"]],
  [95, 105, [" 1", "90", "56789012345"]],
])("from %i to %i every digit goes up", (from, value, passed) => {
  const { container } = render(<Rolling value={value} from={from} />);
  expect(container).toHaveTextContent(String(value));
  expect(strips(container)).toEqual(passed);
});

test("a number that did not grow stands still", () => {
  const { container } = render(<Rolling value={15} from={20} />);
  expect(container.innerHTML).toBe("15");
});

let look: () => void;
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(seen: (entries: object[]) => void) {
        look = () => act(() => seen([{ isIntersecting: true }]));
      }
      observe() {}
      disconnect() {}
    },
  );
});

test("points run up once, from what was seen last", () => {
  const show = (value: number) =>
    render(<RollingPoints value={value} name="pair" />);
  const first = show(25);
  expect(strips(first.container)).toEqual([]);
  look();
  expect(strips(first.container)[0]).toBe(" 12");
  first.unmount();

  const again = show(25);
  expect(strips(again.container)).toEqual([]);
  again.unmount();

  const more = show(35);
  look();
  expect(strips(more.container)[0]).toBe("23");
});

test("signing out forgets the points that were shown", () => {
  localStorage.setItem("vlvu27-points pair", "20");
  localStorage.setItem("something else", "1");
  forgetPoints();
  expect(Object.keys(localStorage)).toEqual(["something else"]);
  localStorage.clear();
});
