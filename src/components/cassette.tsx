import Image from "next/image";

/** The cassette of a mission, with its title written on the label. */
export function Cassette({ title }: { title: string }) {
  return (
    <div className="@container relative w-full max-w-[380px]">
      <Image
        src="/cassette.png"
        alt=""
        width={760}
        height={487}
        loading="eager"
        className="h-auto w-full drop-shadow-[0_5px_4px_#3a223059]"
      />
      {/* Sized by the cassette, so the writing stays on its line. */}
      <p className="absolute top-[21.7%] left-[10.3%] w-[77%] -rotate-[0.9deg] truncate font-hand text-[4.6cqw] leading-[6.9cqw]">
        {title}
      </p>
    </div>
  );
}
