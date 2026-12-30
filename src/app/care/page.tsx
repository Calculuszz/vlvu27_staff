import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { logger } from "@/lib/logger";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { CareHomeView } from "./home";
import { MoodCheckCard } from "./mood-check/card";

export const metadata: Metadata = { title: "Mental Health | Vid Luv Vid U" };

async function CurrentMoodCheck() {
  let survey: Awaited<ReturnType<typeof getCurrentSurvey>>;
  try {
    survey = await getCurrentSurvey();
  } catch (error) {
    unstable_rethrow(error);
    // The rest of the page, with the hotline, must work without this.
    logger.error("mood check card could not load");
    return <MoodCheckCard />;
  }
  return <MoodCheckCard survey={survey} />;
}

export default function CareHome() {
  return (
    <CareHomeView
      moodCheck={
        <Suspense fallback={<MoodCheckCard />}>
          <CurrentMoodCheck />
        </Suspense>
      }
    />
  );
}
