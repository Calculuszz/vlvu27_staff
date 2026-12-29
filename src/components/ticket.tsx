import Image from "next/image";

/**
 * The paper of a ticket, behind what is on it. Only this has the shadow, because
 * Chrome can lose text in a filter that is turned.
 */
export const TicketPaper = ({ className }: { className: string }) => (
  <span aria-hidden className="absolute inset-0 surface-ticket">
    <span className={`absolute inset-0 creased ticket-edge ${className}`} />
  </span>
);

type Edge = { edge: number; corner: number; hole: number; tooth: number };

/** The outline of a ticket, with a hole halfway down both sides. */
function outlineOf(
  width: number,
  height: number,
  { edge, corner, hole, tooth }: Edge,
) {
  const right = width - edge;
  const room = height / 2 - corner - hole;
  const count = Math.round(room / tooth);
  const teeth = (down: 1 | -1) =>
    `a${edge} ${room / count / 2} 0 0 1 0 ${(down * room) / count}`.repeat(
      count,
    );
  const side = (down: 1 | -1) =>
    `${teeth(down)}a${hole} ${hole} 0 0 0 0 ${down * 2 * hole}${teeth(down)}`;
  const turn = `A${corner} ${corner} 0 0 0`;
  return `M${edge + corner} 0H${right - corner}${turn} ${right} ${corner}${side(1)}${turn} ${right - corner} ${height}H${edge + corner}${turn} ${edge} ${height - corner}${side(-1)}${turn} ${edge + corner} 0Z`;
}

/** Where a ticket is still to come: only its outline. */
function MissingTicket({
  width,
  height,
  dash,
  ...edge
}: { width: number; height: number; dash: string } & Edge) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full overflow-visible"
    >
      <path
        d={outlineOf(width, height, edge)}
        fill="#fffbef"
        fillOpacity={0.72}
        stroke="#8a7280"
        strokeWidth={2}
        strokeDasharray={dash}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** One of the two tickets of a pair, for the pages where the other is missing. */
export function PairTicket({
  who,
  name,
  missing = false,
  className,
  children,
}: {
  who: string;
  name: string;
  missing?: boolean;
  className: string;
  /** What is in the place of the photo. */
  children: React.ReactNode;
}) {
  return (
    <div className={`absolute h-[262px] w-[182px] ${className}`}>
      {missing ? (
        <MissingTicket
          width={182}
          height={262}
          edge={4}
          corner={14}
          hole={15}
          tooth={8.5}
          dash="8 7"
        />
      ) : (
        <TicketPaper className="bg-[#e6705a]" />
      )}
      <div
        className={`absolute inset-x-[22px] inset-y-[15px] text-center ${missing ? "" : "bg-[#fffbef]"}`}
      >
        <div
          className={`relative grid h-[150px] place-items-center overflow-hidden font-head text-[54px] leading-none font-bold ${missing ? "" : "bg-[#f3c453] creased"}`}
        >
          {children}
        </div>
        <p className="mt-[9px] text-sm leading-[22px] text-ink-muted">{who}</p>
        <p className="-mx-3 line-clamp-2 px-3 font-head text-[17px] leading-[25px] font-bold wrap-anywhere">
          {name}
        </p>
      </div>
    </div>
  );
}

/** A circle in crayon, ticked once someone has confirmed. */
export function Mark({
  on,
  className = "",
}: {
  on: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`relative block size-10 shrink-0 ${className}`}
    >
      <Image
        src="/textures/crayon-ring.png"
        alt=""
        width={40}
        height={40}
        loading="eager"
        className="size-full"
      />
      {on && (
        <Image
          src="/textures/crayon-check.png"
          alt=""
          width={36}
          height={32}
          loading="eager"
          className="absolute -top-[5%] left-[10%] h-[80%] w-[90%]"
        />
      )}
    </span>
  );
}

/**
 * Whether one of the two has confirmed: a whole ticket in the color of their reel,
 * or the outline of one.
 */
export function ConfirmTicket({
  who,
  on,
  children,
}: {
  who: "me" | "partner";
  on: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      className={`relative grid min-h-[86px] items-center py-[13px] pr-3 pl-5 max-[350px]:pr-1.5 max-[350px]:pl-3.5 ${who === "me" ? "-rotate-[1.2deg]" : "rotate-[1.2deg]"}`}
    >
      {on ? (
        <>
          <TicketPaper
            className={`[--corner:9px] [--edge:3px] [--hole:9px] [--tooth:6.25px] ${who === "me" ? "bg-[#f3c453]" : "bg-[#a585ae]"}`}
          />
          <span className="absolute inset-x-3.5 inset-y-2 bg-[#fffbef]" />
        </>
      ) : (
        <MissingTicket
          width={170}
          height={86}
          edge={3}
          corner={9}
          hole={9}
          tooth={6.25}
          dash="7 6"
        />
      )}
      <span className="relative flex min-w-0 items-center gap-[7px] max-[380px]:gap-1.5">
        <Mark on={on} className="max-[380px]:size-8! max-[350px]:size-7!" />
        <span className="min-w-0 text-sm leading-[21px]">
          <b className="block text-[17px] leading-[25px] max-[380px]:text-base">
            {who === "me" ? "คุณ" : "คู่ของคุณ"}
          </b>{" "}
          <span className={on ? "font-bold text-ok" : ""}>{children}</span>
        </span>
      </span>
    </li>
  );
}
