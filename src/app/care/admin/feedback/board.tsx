"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ErrorText, Field, Picker, plainButton, Tag } from "@/components/ui";
import {
  categories,
  type FeedbackItem,
  type FeedbackReview,
  MAX_TOPIC,
  statuses,
} from "@/lib/feedback/schema";
import { reviewFeedback } from "./actions";

const looks = {
  new: { paper: "surface-paper", tone: "danger" },
  considering: { paper: "surface-paper-cream", tone: "plain" },
  done: { paper: "surface-paper-mist", tone: "ok" },
} as const;

const labelOf = <T extends { id: string; label: string }>(
  list: readonly T[],
  id: string | null,
) => list.find((entry) => entry.id === id)?.label;

function Card({
  item,
  tilt,
  chosen,
  onChoose,
}: {
  item: FeedbackItem;
  tilt: string;
  chosen: boolean;
  onChoose: () => void;
}) {
  const { paper, tone } = looks[item.status];
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className={`group block w-full px-5 pt-6 pb-4 text-left -outline-offset-4 outline-navy focus-visible:outline-2 aria-pressed:outline-2 ${paper} ${tilt}`}
      onClick={onChoose}
    >
      <span className="line-clamp-4 font-hand text-[17px] leading-7 wrap-break-word group-hover:underline">
        {item.message}
      </span>
      <span className="mt-1 -ml-1 flex flex-wrap">
        <Tag>
          {item.topic ?? labelOf(categories, item.category) ?? "ไม่ได้เลือกหมวด"}
        </Tag>
        <Tag tone={tone}>{labelOf(statuses, item.status)}</Tag>
      </span>
    </button>
  );
}

function Editor({ item }: { item: FeedbackItem }) {
  const [review, setReview] = useState<Omit<FeedbackReview, "id">>({
    category: item.category,
    topic: item.topic,
    status: item.status,
  });
  const [problem, setProblem] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [saving, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  // On a phone this opens above the list, so bring it into view.
  useEffect(() => heading.current?.focus(), []);

  function change(patch: Partial<typeof review>) {
    setSaved(false);
    setReview({ ...review, ...patch });
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    startSaving(async () => {
      try {
        const refused = await reviewFeedback({
          id: item.id,
          ...review,
          topic: review.category === "other" ? review.topic : null,
        });
        setProblem(refused);
        setSaved(!refused);
      } catch {
        setSaved(false);
        setProblem("เน็ตหลุดระหว่างบันทึก ลองอีกครั้ง");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <h2
        ref={heading}
        tabIndex={-1}
        className="scroll-mt-10 text-[21px] leading-8 font-bold outline-none"
      >
        จัดการความเห็นนี้
      </h2>
      <div className="px-[18px] py-3 surface-paper">
        <p
          tabIndex={0}
          className="max-h-52 overflow-y-auto wrap-break-word whitespace-pre-line outline-navy focus-visible:outline-2"
        >
          {item.message}
        </p>
      </div>
      <Picker
        label="หมวด"
        value={review.category ?? ""}
        disabled={saving}
        options={[
          { value: "", name: "ไม่ได้เลือกหมวด" },
          ...categories.map(({ id, label }) => ({ value: id, name: label })),
        ]}
        onChange={(value) =>
          change({
            category: categories.find(({ id }) => id === value)?.id ?? null,
          })
        }
      />
      {review.category === "other" && (
        <Field
          label="หัวข้อ (ไม่ใส่ก็ได้)"
          value={review.topic ?? ""}
          maxLength={MAX_TOPIC}
          autoComplete="off"
          disabled={saving}
          onChange={(event) => change({ topic: event.target.value })}
        />
      )}
      <Picker
        label="สถานะ"
        value={review.status}
        disabled={saving}
        options={statuses.map(({ id, label }) => ({ value: id, name: label }))}
        onChange={(value) =>
          change({
            status: statuses.find(({ id }) => id === value)?.id ?? "new",
          })
        }
      />
      <button
        type="submit"
        disabled={saving}
        className={`${plainButton} mt-1 w-full`}
      >
        {saving ? "กำลังบันทึก…" : "บันทึก"}
      </button>
      <div role="status" className="font-bold empty:hidden">
        {saved && "บันทึกแล้ว"}
      </div>
      <div role="alert" className="empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      {/* Takes no text along: a summary must not quote one message. */}
      <Link
        href="/care/admin/changes"
        className="inline-flex min-h-11 items-center self-start underline underline-offset-4"
      >
        สรุปเป็น You Said, We Did
      </Link>
    </form>
  );
}

export function FeedbackBoard({ items }: { items: FeedbackItem[] }) {
  const [chosenId, setChosenId] = useState<string>();
  const chosen = items.find((item) => item.id === chosenId);

  return (
    <div className="mt-6 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_322px]">
      <ul className="grid items-start gap-x-[18px] gap-y-6 sm:max-lg:grid-cols-2 xl:grid-cols-2">
        {items.map((item, index) => (
          <li key={item.id} className="sm:max-lg:even:mt-6 xl:even:mt-6">
            <Card
              item={item}
              tilt={
                index % 4 === 0 || index % 4 === 3
                  ? "-rotate-[0.7deg]"
                  : "rotate-[0.7deg]"
              }
              chosen={item.id === chosenId}
              onChoose={() => setChosenId(item.id)}
            />
          </li>
        ))}
      </ul>
      <section
        aria-label="จัดการความเห็น"
        className={`relative rotate-[0.8deg] px-8 pt-3 pb-8 surface-paper-teal max-lg:order-first max-lg:mt-4 lg:sticky lg:top-9 ${chosen ? "" : "max-lg:hidden"}`}
      >
        <Image
          src="/textures/washi-lilac.png"
          alt=""
          width={92}
          height={28}
          className="absolute -top-9 left-1/2 -translate-x-1/2 -rotate-3 opacity-95"
        />
        {chosen ? (
          <Editor key={chosen.id} item={chosen} />
        ) : (
          <>
            <h2 className="text-[21px] leading-8 font-bold">เลือกความเห็น</h2>
            <p className="mt-1">กดข้อความด้านซ้ายเพื่ออ่านเต็ม แล้วตั้งหมวดกับสถานะ</p>
          </>
        )}
      </section>
    </div>
  );
}
