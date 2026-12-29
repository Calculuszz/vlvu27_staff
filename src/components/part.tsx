import { unstable_rethrow } from "next/navigation";
import { logger } from "@/lib/logger";

/**
 * A part of a page that loads its own data. When that fails, the rest of the page
 * still works. Put it inside Suspense.
 */
export async function Part({
  load,
  failed = null,
}: {
  load: () => Promise<React.ReactNode>;
  failed?: React.ReactNode;
}) {
  try {
    return await load();
  } catch (error) {
    unstable_rethrow(error);
    logger.error("a part of a page could not load");
    return failed;
  }
}
