import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { SoonNotice } from "../../soon";
import { MessagesFrame } from "../frame";

export const metadata: Metadata = { title: "จดหมายลับ | Vid Luv Vid U" };

export default function LettersPage() {
  return (
    <MessagesFrame current="letters" title="จดหมายลับ">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-7 pb-6">
        <Suspense fallback={<Loading />}>
          <SoonNotice page="/buddy/messages/letters" name="จดหมายลับ" />
        </Suspense>
      </div>
    </MessagesFrame>
  );
}
