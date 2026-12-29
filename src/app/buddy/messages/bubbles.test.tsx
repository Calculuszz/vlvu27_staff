import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Message } from "@/lib/messages/schema";
import { Bubbles } from "./bubbles";

const message = (id: string, sent_at: string, is_mine: boolean) =>
  ({
    id,
    body: id,
    sent_at,
    is_mine,
    status: "shown",
    clip_id: null,
    clip_caption: null,
  }) as Message;

test("only what the partner sends after the chat opened slides in", () => {
  render(
    <ul>
      <Bubbles
        messages={[
          message("older", "2027-01-05T10:00:00Z", false),
          message("last", "2027-01-05T10:01:00Z", false),
          message("mine", "2027-01-05T10:02:00Z", true),
          message("new", "2027-01-05T10:03:00Z", false),
        ]}
        today=""
        partner="A"
        chat="1"
        openedWith="2027-01-05T10:01:00Z"
      />
    </ul>,
  );
  const slides = ["older", "last", "mine", "new"].filter((body) =>
    screen.getByText(body).closest("li")?.className.includes("message-in"),
  );
  expect(slides).toEqual(["new"]);
});
