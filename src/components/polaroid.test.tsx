import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Polaroid } from "./polaroid";

test("shows the photo itself, and does not ask the server for it", () => {
  const { container } = render(
    <Polaroid size="mine" letter="A" picture="/9j/4AAQ" />,
  );
  expect(container.querySelector("img[src^='data:']")).toHaveAttribute(
    "src",
    "data:image/jpeg;base64,/9j/4AAQ",
  );
});
