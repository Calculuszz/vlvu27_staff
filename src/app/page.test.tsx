import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("./care/mood-check/prompt", () => ({ MoodCheckPrompt: () => null }));

test("shows the project name", () => {
  render(<Home />);
  expect(
    screen.getByRole("heading", { name: "Vid Luv Vid U 2027" }),
  ).toBeInTheDocument();
});
