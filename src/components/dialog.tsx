import { useId } from "react";

/** A paper in the middle of the screen, for one thing to decide or fill in. */
export function Dialog({
  title,
  busy,
  roomy = false,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  /** Closing it now would hide whether it worked. */
  busy: boolean;
  /** A little wider, with more space around the text. */
  roomy?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
}) {
  const titleId = useId();
  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-labelledby={titleId}
      className={`m-auto w-[calc(100%-2rem)] opens-as-dialog bg-transparent text-ink backdrop:bg-[#3a22308c] ${roomy ? "max-w-[511px]" : "max-w-[492px]"}`}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={onClose}
    >
      <form
        noValidate
        className={`surface-paper ${roomy ? "px-6 py-7 sm:px-8" : "px-6 py-5"}`}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <h2 id={titleId} className="text-[25px] leading-[38px] font-bold">
          {title}
        </h2>
        {children}
      </form>
    </dialog>
  );
}
