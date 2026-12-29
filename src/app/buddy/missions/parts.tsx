import { MissionTape } from "@/components/mission-tape";

/** The tape on a strip of paper that runs off both sides of the page. */
export const TapeOnPaper = (tape: React.ComponentProps<typeof MissionTape>) => (
  <div className="relative">
    <div
      aria-hidden
      className="absolute -inset-x-[49px] top-[66px] h-[130px] -rotate-3 surface-paper-blush"
    />
    <div className="relative mx-auto max-w-[290px]">
      <MissionTape {...tape} />
    </div>
  </div>
);
