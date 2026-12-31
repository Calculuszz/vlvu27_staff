import { Paper } from "./ui";

/** The white paper of a scene, a little wider than the text column. */
export const scenePaper = "relative -mx-[13.7px] px-[25.7px] surface-paper";
export const sceneObject =
  "absolute max-w-none drop-shadow-[0_5px_4px_#3a223059]";

/**
 * A whole page with a collage on top, a sheet of paper that says what is going
 * on, and buttons at the bottom. For the pages around signing in.
 */
export function Scene({
  picture,
  pictureClassName,
  front,
  actions,
  children,
  as: Tag = "main",
}: {
  /** Placed inside a box as wide as the phone in the design, 390px. */
  picture: React.ReactNode;
  /** The height, up to where the paper starts. */
  pictureClassName: string;
  /** What lies on top of the paper. */
  front?: React.ReactNode;
  actions: React.ReactNode;
  children: React.ReactNode;
  /** "div" inside a page that already has a <main>. */
  as?: "main" | "div";
}) {
  return (
    <Paper system="main">
      <div className="overflow-x-clip tablet:flex tablet:min-h-dvh tablet:flex-col tablet:justify-center tablet:pt-14 tablet:pb-4">
        <Tag className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6 tablet:min-h-0 low-tablet:[zoom:0.8]">
          <div
            aria-hidden
            className={`relative left-1/2 w-[390px] shrink-0 -translate-x-1/2 ${pictureClassName}`}
          >
            {picture}
          </div>
          {children}
          {front}
          <div className="mt-auto flex flex-col items-center pt-3 tablet:pt-6">
            {actions}
          </div>
        </Tag>
      </div>
    </Paper>
  );
}
