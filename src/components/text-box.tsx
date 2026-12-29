import { useId } from "react";
import { ErrorText } from "./ui";

/** A text box of several lines, which says when the text gets too long. */
export function TextBox({
  label,
  max,
  error,
  value,
  ...input
}: {
  label: string;
  max: number;
  error?: string;
  value: string;
} & React.ComponentProps<"textarea">) {
  const id = useId();
  const left = max - value.length;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="leading-6 font-bold">
        {label}
      </label>
      <textarea
        {...input}
        id={id}
        value={value}
        maxLength={max}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : left <= 100 ? `${id}-left` : undefined
        }
        className="block field-sizing-content min-h-[124px] w-full resize-none surface-outline bg-surface px-3.5 py-[11px] outline-none placeholder:text-ink-muted"
      />
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
      {!error && left <= 100 && (
        <p id={`${id}-left`} className="text-sm leading-[22px]">
          พิมพ์ได้อีก {left} ตัวอักษร
        </p>
      )}
    </div>
  );
}
