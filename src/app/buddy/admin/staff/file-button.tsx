import Image from "next/image";
import { focusRing } from "@/components/ui";

/** Chooses the file from HR. Nothing is sent until the import. */
export function FileButton({
  className,
  disabled,
  onChoose,
  children,
}: {
  className: string;
  disabled: boolean;
  onChoose: (file: File) => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`relative ${className} ${focusRing} ${disabled ? "opacity-60" : "cursor-pointer"}`}
    >
      <Image src="/icons/upload.svg" alt="" width={24} height={24} />
      {children}
      <input
        type="file"
        accept=".xlsx,.csv"
        disabled={disabled}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So the same file can be chosen again after a change.
          event.target.value = "";
          if (file) onChoose(file);
        }}
      />
    </label>
  );
}
