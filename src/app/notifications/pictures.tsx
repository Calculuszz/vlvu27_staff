import Image from "next/image";
import { sticker } from "@/components/ui";
import type { Notification } from "@/lib/notifications/schema";

const pictures = {
  chat: { src: "/paper-plane.png", width: 64, height: 52 },
  mission: { src: "/cassette.png", width: 76, height: 49 },
  letter: { src: "/envelope.png", width: 76, height: 54 },
};

/** What a notification is about, as a sticker. */
export const Picture = ({
  kind,
  className = "",
}: {
  kind: Notification["kind"];
  className?: string;
}) => (
  <Image
    {...pictures[kind]}
    alt=""
    loading="eager"
    className={`${sticker} -rotate-6 ${className}`}
  />
);
