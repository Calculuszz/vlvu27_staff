import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Polaroid } from "@/components/polaroid";
import { getMyPhoto } from "@/lib/buddy-profile/data";
import { initial } from "@/lib/staff/initial";
import { getMe } from "@/lib/staff/me";
import { ProfileMenu } from "./notifications/profile-menu";

async function Photo() {
  const picture = getMyPhoto();
  let name = "";
  try {
    name = (await getMe())?.info?.nickname ?? "";
  } catch (error) {
    unstable_rethrow(error);
  }
  return (
    <Polaroid
      size="small"
      letter={initial(name)}
      picture={await picture}
      className="rotate-4"
    />
  );
}

const blank = <Polaroid size="small" letter="" className="rotate-4" />;
/** In the bar of a page, which is lower than the photo. */
export const inBar = "relative mr-2 h-11 w-[62px] shrink-0";

/** The way to the notifications and the profile of the visitor. */
export const MyMenu = ({ className }: { className: string }) => (
  <ProfileMenu className={className}>
    <Suspense fallback={blank}>
      <Photo />
    </Suspense>
  </ProfileMenu>
);

/** While the page is loading. */
export const BlankMenu = () => (
  <ProfileMenu className={inBar}>{blank}</ProfileMenu>
);
