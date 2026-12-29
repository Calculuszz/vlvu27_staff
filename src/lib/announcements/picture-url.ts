import { env } from "@/env";

export const BUCKET = "announcement-images";

/** Where the browser loads the picture of an event from. */
export function pictureUrl(picture: string) {
  return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${picture}`;
}
