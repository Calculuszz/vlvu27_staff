/** The letter on someone's photo. Skips vowels written before the consonant. */
export function initial(name: string) {
  return name.match(/[^\sเแโใไ]/u)?.[0].toUpperCase() ?? "";
}
