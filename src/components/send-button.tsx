import Image from "next/image";
import { preload } from "react-dom";
import { mainButton } from "./ui";

/**
 * The main button of a form. While the form is being sent it shrinks into a reel
 * that turns, and cannot be pressed again. With `done` a check mark is drawn in
 * its place, before the button is back.
 */
export function SendButton({
  sending,
  sendingText = "กำลังส่ง…",
  done = false,
  className = "",
  children,
  ...button
}: Omit<React.ComponentProps<"button">, "disabled"> & {
  sending: boolean;
  sendingText?: string;
  /** It worked, and the person stays on the page. */
  done?: boolean;
}) {
  // Fetched ahead, because the connection may be what makes sending slow.
  preload("/reel-mate.png", { as: "image" });
  preload("/textures/crayon-check.png", { as: "image" });

  const moving = sending
    ? "motion-safe:max-w-[62px] motion-safe:px-0! motion-safe:before:opacity-0"
    : done
      ? "motion-safe:animate-button-back motion-safe:before:animate-paper-back"
      : "max-w-full";
  return (
    <button
      type="submit"
      {...button}
      disabled={sending}
      className={`${mainButton} relative mx-auto w-full disabled:opacity-100! motion-safe:transition-[max-width] motion-safe:duration-300 motion-safe:ease-out motion-safe:before:transition-opacity ${moving} ${className}`}
    >
      {sending ? (
        <>
          <Image
            src="/reel-mate.png"
            alt=""
            width={58}
            height={58}
            unoptimized
            className="w-6 shrink-0 drop-shadow-[0_2px_2px_#3a223047] motion-safe:w-[58px] motion-safe:animate-spin"
          />
          <span className="motion-safe:sr-only">{sendingText}</span>
        </>
      ) : (
        <span
          className={`contents ${done ? "motion-safe:*:animate-words-back" : ""}`}
        >
          {done && (
            <span
              aria-hidden
              className="absolute! inset-0 m-auto hidden size-[58px] place-items-center bg-[url(/textures/crayon-ring.png)] bg-contain motion-safe:grid motion-safe:animate-check-ring!"
            >
              <Image
                src="/textures/crayon-check.png"
                alt=""
                width={34}
                height={31}
                unoptimized
                className="animate-check-drawn"
              />
            </span>
          )}
          <span className="flex items-center gap-2">{children}</span>
        </span>
      )}
    </button>
  );
}
