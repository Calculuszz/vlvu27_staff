const strips = [
  "bg-[url(/textures/strip-lined.png)]",
  "bg-[url(/textures/strip-kraft.png)]",
  "bg-[url(/textures/strip-pink.png)]",
];

/** The torn strip of paper that a favorite food is written on. */
export const foodStrip = (index: number) =>
  `bg-size-[100%_100%] leading-[26px] font-semibold drop-shadow-[0_2px_2px_#3a223047] ${strips[index % strips.length]}`;
