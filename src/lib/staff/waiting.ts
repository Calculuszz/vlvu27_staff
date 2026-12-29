import "server-only";
import { cache } from "react";
import { listDataQuestions } from "@/lib/data-questions/data";
import { getDeletionDuty } from "@/lib/deletion/data";
import { listFeedback } from "@/lib/feedback/data";
import { countWaitingReports } from "@/lib/message-reports/data";
import { getSupportDuty } from "@/lib/support/desk";
import { getMe } from "./me";

/**
 * How much waits in the inbox, and which duties this person has. Read once per
 * request, for the menu and the first admin page. Nobody without the role or a
 * duty gets a number.
 */
export const getWaiting = cache(async () => {
  const isAdmin = (await getMe())?.info?.roles.includes("admin") ?? false;
  const [reports, questions, feedback, support, deletion] = await Promise.all([
    isAdmin ? countWaitingReports() : 0,
    isAdmin ? listDataQuestions() : [],
    isAdmin ? listFeedback() : [],
    getSupportDuty(),
    getDeletionDuty(),
  ]);
  return {
    reports,
    questions: questions.filter(({ answer }) => answer === null).length,
    feedback: feedback.filter(({ status }) => status === "new").length,
    // The backup only steps in once a request is overdue.
    requests:
      (support?.duty === "backup" ? support.overdue : support?.waiting) ?? 0,
    support,
    deletion,
  };
});
