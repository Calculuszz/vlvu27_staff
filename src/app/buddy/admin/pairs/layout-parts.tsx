import Image from "next/image";

/** The table on the left, and who has no pair yet on the right. */
export const columns =
  "grid items-start gap-x-[21px] gap-y-10 xl:grid-cols-[minmax(0,1fr)_315px]";

export function PairsHeader({
  summary,
  children,
}: {
  summary: string;
  /** The button on the right. */
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <header>
        <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
          จัดการคู่
        </h1>
        <p>{summary}</p>
      </header>
      {children}
    </div>
  );
}

export function PairTable({
  busy,
  ref,
  children,
}: {
  busy?: boolean;
  ref?: React.Ref<HTMLTableElement>;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 pt-2.5 pb-3 surface-paper sm:-mx-2.5 sm:px-[15px] sm:pb-[9px]">
      <table
        ref={ref}
        tabIndex={-1}
        aria-label="คู่ทั้งหมด"
        aria-busy={busy}
        className="w-full outline-none max-sm:block sm:table-fixed"
      >
        <thead className="text-left max-sm:sr-only">
          <tr className="*:border-b-2 *:border-ink *:pt-4 *:pb-2 *:pl-4 *:font-bold">
            <th scope="col" className="w-[10%]">
              คู่
            </th>
            <th scope="col" className="w-[24.9%] font-head font-normal!">
              Buddy
            </th>
            <th scope="col" className="w-[24.9%] font-head font-normal!">
              Budder
            </th>
            <th scope="col">สถานะ</th>
            <td className="w-[16%]" />
          </tr>
        </thead>
        <tbody className="max-sm:block">{children}</tbody>
      </table>
    </div>
  );
}

/** A piece of kraft paper that is taped to the page. */
export function KraftCard({
  className,
  tapeClassName,
  children,
}: {
  className: string;
  tapeClassName: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`relative mx-auto w-full max-w-[420px] surface-paper-kraft xl:mx-0 ${className}`}
    >
      <Image
        src="/textures/washi-coral.png"
        alt=""
        width={92}
        height={28}
        className={`absolute left-1/2 h-7 w-[92px] max-w-none -translate-x-1/2 opacity-94 ${tapeClassName}`}
      />
      {children}
    </section>
  );
}
