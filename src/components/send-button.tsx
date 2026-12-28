import Image from "next/image";
import { preload } from "react-dom";
import { mainButton } from "./ui";

/**
 * The main button of a form. While the form is being sent it says so and cannot
 * be pressed again.
 */
export function SendButton({
  sending,
  sendingText = "กำลังส่ง…",
  className = "",
  children,
  ...button
}: Omit<React.ComponentProps<"button">, "disabled"> & {
  sending: boolean;
  sendingText?: string;
}) {
  // Fetched ahead, because the connection may be what makes sending slow.
  preload("/reel-mate.png", { as: "image" });

  return (
    <button
      type="submit"
      {...button}
      disabled={sending}
      className={`w-full ${sending ? "flex min-h-[58px] items-center justify-center gap-2 surface-outline bg-surface px-6 leading-6 font-bold text-ink-muted" : mainButton} ${className}`}
    >
      {sending ? (
        <>
          <Image
            src="/reel-mate.png"
            alt=""
            width={24}
            height={24}
            unoptimized
            className="motion-safe:animate-spin"
          />
          {sendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}
