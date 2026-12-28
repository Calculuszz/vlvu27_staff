import { z } from "zod";
import { getThanksPicture } from "@/lib/thanks/data";

/** A picture in a message, for whoever may see that message. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/care/thanks/picture/[id]">,
) {
  const id = z.guid().safeParse((await params).id);
  const picture = id.success && (await getThanksPicture(id.data));
  // Not kept by the browser, because the sender can take it back.
  const headers = { "Cache-Control": "private, no-store" };
  if (!picture) return new Response(null, { status: 404, headers });
  return new Response(picture, {
    headers: {
      ...headers,
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
