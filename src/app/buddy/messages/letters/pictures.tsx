import Image from "next/image";

const shadow = "h-auto max-w-none drop-shadow-[0_5px_4px_#3a223059]";

export const ClosedEnvelope = ({ className }: { className: string }) => (
  <Image
    src="/envelope.png"
    alt=""
    width={760}
    height={538}
    sizes="362px"
    loading="eager"
    className={`${shadow} ${className}`}
  />
);

export const OpenEnvelope = ({ className }: { className: string }) => (
  <Image
    src="/envelope-open.png"
    alt=""
    width={760}
    height={789}
    sizes="402px"
    loading="eager"
    className={`${shadow} ${className}`}
  />
);
