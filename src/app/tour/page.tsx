import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { MainPage } from "@/components/ui";
import { getMyAlias, getMyPhoto } from "@/lib/buddy-profile/data";
import { logger } from "@/lib/logger";
import { requireStaff } from "@/lib/staff/current";
import { PairCard } from "../buddy/pair-card";
import { samplePartner } from "./examples";
import { Tour } from "./tour";

export const metadata: Metadata = { title: "วิธีใช้เว็บ | Vid Luv Vid U" };

/** Undefined when it could not be loaded, which must not stop the tour. */
async function aliasIfKnown() {
  try {
    return await getMyAlias("/tour");
  } catch (error) {
    unstable_rethrow(error);
    logger.error("the alias could not load for the tour");
  }
}

async function Start() {
  const { nickname } = await requireStaff("/tour");
  const [photo, alias] = await Promise.all([getMyPhoto(), aliasIfKnown()]);
  const called = alias ?? "นักซิ่งสะพานลอย";
  return (
    <Tour
      alias={called}
      name={nickname ?? ""}
      photo={photo}
      isNew={alias === null}
      pair={<PairCard alias={called} partner={samplePartner} />}
    />
  );
}

export default function TourPage() {
  return (
    <Suspense
      fallback={
        <MainPage title="วิธีใช้เว็บ" waiting>
          <Loading />
        </MainPage>
      }
    >
      <Start />
    </Suspense>
  );
}
