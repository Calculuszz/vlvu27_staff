import { MAX_PICTURE_BYTES } from "./schema";

const MAX_SIDE = 1280;

/**
 * Draws a chosen picture again as a small JPEG, in base64. The new file has none
 * of what a phone writes into a photo, such as the place, the time and the
 * model, and the name of the file is never sent.
 */
export async function redrawPicture(file: File) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  // JPEG has no transparency, which would turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();

  for (const quality of [0.82, 0.65, 0.45, 0.25]) {
    const [head, data] = canvas.toDataURL("image/jpeg", quality).split(",");
    if (head !== "data:image/jpeg;base64" || !data) break;
    if (data.length * 0.75 <= MAX_PICTURE_BYTES) return data;
  }
  throw new Error("Picture too large");
}
