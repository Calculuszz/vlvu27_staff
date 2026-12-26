import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "./page";

test("shows the project name", () => {
  render(<Home />);
  expect(
    screen.getByRole("heading", { name: "Vid Luv Vid U" }),
  ).toBeInTheDocument();
});
