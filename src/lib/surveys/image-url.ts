import { env } from "@/env";

export const BUCKET = "survey-images";

/** Where the browser loads an option's picture from. */
export function imageUrl(image: string) {
  return image.startsWith("battery-")
    ? `/batteries/${image}.png`
    : `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${image}`;
}
