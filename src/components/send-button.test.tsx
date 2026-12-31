import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { SendButton } from "./send-button";

test("it says that it is sending, and cannot be pressed again", () => {
  render(<SendButton sending>Save</SendButton>);
  expect(screen.getByRole("button", { name: "กำลังส่ง…" })).toBeDisabled();
});

test("the check mark does not take its name away", () => {
  const { container, rerender } = render(
    <SendButton sending={false}>Save</SendButton>,
  );
  expect(container.querySelector('[src*="crayon-check"]')).toBeNull();
  rerender(
    <SendButton sending={false} done>
      Save
    </SendButton>,
  );
  expect(container.querySelector('[src*="crayon-check"]')).not.toBeNull();
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
});
