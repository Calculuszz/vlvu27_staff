export type Box = { left: number; top: number; right: number; bottom: number };

const EDGE = 4;
const MARGIN = 14;
/** As wide as a page. */
const COLUMN = 480;
/** For the card, under a target that is almost as high as the screen. */
const CARD_ROOM = 226;
/** The two pictures of a hand: how large, and where the finger ends. */
const HANDS = {
  up: { width: 104, height: 109, tipX: 0.09, tipY: 0.1 },
  down: { width: 112, height: 99, tipX: 0.077, tipY: 0.941 },
};

/** Where everything goes around the target, on a screen of any size. */
export function placeAround(
  target: Box,
  { room, tap = false }: { room: number; tap?: boolean },
  screen: { width: number; height: number },
  cardHeight: number,
) {
  const left = Math.max(EDGE, target.left - room);
  const top = Math.max(EDGE, target.top - room);
  const right = Math.min(screen.width - EDGE, target.right + room);
  let bottom = Math.min(screen.height - EDGE, target.bottom + room);
  const large = bottom - top > screen.height / 2;
  if (large) bottom = Math.min(bottom, screen.height - CARD_ROOM);
  const width = right - left;
  const height = bottom - top;

  const low = !large && (top + bottom) / 2 > screen.height * 0.51;
  const small = height < 110;
  const wanted = large
    ? screen.height - MARGIN - cardHeight
    : low
      ? // Above it, and above the hand if that points down.
        top - (tap && small ? 96 : 22) - cardHeight
      : bottom + (tap ? 74 : 22);
  const highest = screen.height - MARGIN - cardHeight;
  const card = Math.max(MARGIN, Math.min(wanted, highest));

  const x = left + width * (width < 200 ? 0.5 : 0.72);
  const y = top + height * (small ? 0.5 : 0.62);
  const points = low && small ? "down" : "up";
  const hand = HANDS[points];

  const aside = Math.max(MARGIN, (screen.width - COLUMN) / 2 + MARGIN);
  return {
    light: { left, top, width, height },
    card,
    finger: { x, y },
    hand: {
      points,
      width: hand.width,
      left: x - hand.width * hand.tipX,
      top: y - hand.height * hand.tipY,
      origin: `${hand.tipX * 100}% ${hand.tipY * 100}%`,
      // Turned around the finger where it would leave the screen.
      mirrored: x + hand.width * (1 - hand.tipX) > screen.width,
    },
    /** The way out is in the corner at the top, unless the target is there. */
    skip: {
      right: aside,
      atEnd: top < 70 && right > screen.width - aside - 70,
    },
  } as const;
}
