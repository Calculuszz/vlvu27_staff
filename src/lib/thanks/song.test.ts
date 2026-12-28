import { expect, test } from "vitest";
import { songLink, songService } from "./song";

const youtube = "https://www.youtube.com/watch?v=abcdefghi-_";
const track = "https://open.spotify.com/track/0123456789abcdefghijAB";

test.each([
  ["https://youtu.be/abcdefghi-_?si=whoShared", youtube],
  ["https://m.youtube.com/watch?app=desktop&v=abcdefghi-_&t=3", youtube],
  ["https://music.youtube.com/watch?v=abcdefghi-_&si=whoShared", youtube],
  [`${track}?si=whoShared`, track],
  ["https://open.spotify.com/intl-th/track/0123456789abcdefghijAB?si=x", track],
  [
    "https://music.apple.com/th/album/some-name/123?i=456&ls=1",
    "https://music.apple.com/th/album/123?i=456",
  ],
  [
    "https://music.apple.com/th/song/some-name/456",
    "https://music.apple.com/th/song/456",
  ],
])("keeps only the song of %s", (text, link) => {
  expect(songLink(text)).toBe(link);
  expect(songLink(link)).toBe(link);
});

test.each([
  "",
  "ชื่อเพลง",
  "javascript:alert(1)",
  "https://example.com/watch?v=abcdefghi-_",
  "https://youtube.com.example.com/watch?v=abcdefghi-_",
  "https://www.youtube.com/@someone",
  "https://open.spotify.com/playlist/0123456789abcdefghijAB",
  "https://spotify.link/abc",
  "https://music.apple.com/th/album/some-name/123",
])("refuses %s", (text) => {
  expect(songLink(text)).toBeUndefined();
});

test("names the service", () => {
  expect(songService(youtube)).toBe("YouTube");
  expect(songService(track)).toBe("Spotify");
});
