import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { MoodCheckSheet } from "./sheet";

/** Put this on the page people land on after signing in, inside Suspense. */
export async function MoodCheckPrompt() {
  const survey = await getCurrentSurvey();
  if (!survey || survey === "signed-out" || !survey.remind) return null;
  return (
    <MoodCheckSheet
      id={survey.id}
      questions={survey.questions}
      closes={survey.closes}
      nextOpens={survey.nextOpens}
    />
  );
}
