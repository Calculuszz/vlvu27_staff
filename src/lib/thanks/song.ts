const services = {
  "www.youtube.com": "YouTube",
  "open.spotify.com": "Spotify",
  "music.apple.com": "Apple Music",
};

/**
 * The plain link to one song, or nothing when the text is not one. Copied links
 * carry codes that can tell who shared them, so the link is made again from the
 * ID of the song. Short links hide such a code, so they are refused.
 */
export function songLink(text: string) {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  const path = url.pathname.split("/").filter(Boolean);
  const host = url.hostname.replace(/^(www|m)\./, "");

  if (["youtube.com", "music.youtube.com", "youtu.be"].includes(host)) {
    const id =
      host === "youtu.be"
        ? path[0]
        : path[0] === "shorts"
          ? path[1]
          : url.searchParams.get("v");
    if (id && /^[\w-]{11}$/.test(id)) {
      return `https://www.youtube.com/watch?v=${id}`;
    }
  }
  if (host === "open.spotify.com") {
    // Some links start with the language, such as /intl-th/track/…
    const id = path.at(-2) === "track" ? path.at(-1) : undefined;
    if (id && /^[A-Za-z0-9]{22}$/.test(id)) {
      return `https://open.spotify.com/track/${id}`;
    }
  }
  if (host === "music.apple.com") {
    const [country, kind] = path;
    const id = path.at(-1);
    const track = url.searchParams.get("i");
    if (!/^[a-z]{2}$/.test(country ?? "") || !/^\d{1,20}$/.test(id ?? "")) {
      return;
    }
    if (kind === "song") return `https://music.apple.com/${country}/song/${id}`;
    if (kind === "album" && track && /^\d{1,20}$/.test(track)) {
      return `https://music.apple.com/${country}/album/${id}?i=${track}`;
    }
  }
}

/** Where a link from songLink leads, such as "Spotify". */
export function songService(link: string) {
  return services[new URL(link).hostname as keyof typeof services];
}
