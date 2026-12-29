"use client";

import { useState, useTransition } from "react";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { Sheet } from "@/components/sheet";
import { TextBox } from "@/components/text-box";
import { Choice, ErrorText, quietButton } from "@/components/ui";
import { type Clip, MAX_NOTE } from "@/lib/clips/schema";
import { type Chat, partnerName, partnerRole } from "@/lib/messages/schema";
import { signedOut } from "@/lib/staff/messages";
import { sendMessage } from "../messages/actions";

/** Sends a clip to the partner, with a few words if someone likes. */
export function SendSheet({
  clip,
  chats,
  wanted,
  onSent,
  onClose,
}: {
  clip: Clip;
  /** The ones that are open, at least one. */
  chats: Chat[];
  /** The chat to start with. */
  wanted?: string;
  onSent: (chat: string) => void;
  onClose: () => void;
}) {
  const [chat, setChat] = useState(
    () => (chats.find(({ id }) => id === wanted) ?? chats[0]!).id,
  );
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sending, startSending] = useTransition();
  // One for each chat and kept between tries, so nothing arrives twice.
  const [ids] = useState(
    () => new Map(chats.map(({ id }) => [id, crypto.randomUUID()])),
  );

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(undefined);
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await sendMessage({
          chat,
          id: ids.get(chat)!,
          body: note,
          clip: clip.id,
        });
      } catch {
        refused = "เน็ตหลุดระหว่างส่ง ลองอีกครั้ง";
      }
      startSending(() => (refused ? setProblem(refused) : onSent(chat)));
    });
  }

  return (
    <>
      <Sheet title="ส่งเข้าแชทของเรา" locked={sending} onClose={onClose}>
        <form noValidate onSubmit={submit}>
          <p className="mt-1 wrap-anywhere">{clip.caption}</p>
          {chats.length > 1 && (
            <fieldset disabled={sending} className="mt-3">
              <legend className="leading-6 font-bold">ส่งให้ใคร</legend>
              {chats.map((one) => (
                <Choice
                  key={one.id}
                  name="chat"
                  note={partnerRole(one.my_role)}
                  checked={one.id === chat}
                  onChange={() => setChat(one.id)}
                >
                  {partnerName(one)}
                </Choice>
              ))}
            </fieldset>
          )}
          <div className="mt-3">
            <TextBox
              label="เขียนถึงคู่ของคุณ (ไม่ใส่ก็ได้)"
              max={MAX_NOTE}
              value={note}
              readOnly={sending}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <div role="alert" className="mt-2 flex empty:hidden">
            {problem && problem !== signedOut && (
              <ErrorText>{problem}</ErrorText>
            )}
          </div>
          <div className="mt-4 flex flex-col items-center gap-1">
            <SendButton sending={sending}>ส่งคลิปนี้</SendButton>
            <button
              type="button"
              disabled={sending}
              className={quietButton}
              onClick={onClose}
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </Sheet>
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </>
  );
}
