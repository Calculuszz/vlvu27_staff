/**
 * The number of the video in a TikTok link. Only the number is kept, because a
 * copied link carries codes that can tell who shared it. A short link has no
 * number in it, and only TikTok knows where it leads.
 */
export function readClipLink(
  text: string,
): { video: string } | { problem: "short" | "unknown" } {
  const unknown = { problem: "unknown" } as const;
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return unknown;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return unknown;
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "vt.tiktok.com" || host === "vm.tiktok.com")
    return { problem: "short" };
  if (host !== "tiktok.com") return unknown;
  if (/^\/t\/\w/.test(url.pathname)) return { problem: "short" };
  const video = /^\/@[^/]*\/video\/(\d{10,20})\/?$/.exec(url.pathname)?.[1];
  return video ? { video } : unknown;
}
