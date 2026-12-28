const site = "http://site.invalid";

/**
 * Where to go after signing in. The address comes from the browser, so anything
 * that would leave this website becomes the overview.
 */
export function nextPage(address: unknown) {
  if (typeof address !== "string" || !address.startsWith("/")) return "/";
  const url = URL.parse(address, site);
  // Browsers read "//", "/\" and "/<tab>/" as the start of another website.
  if (url?.origin !== site || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search + url.hash;
}

export const loginPage = (next: string) =>
  `/login?${new URLSearchParams({ next })}` as const;
