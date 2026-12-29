import { ViewTransition } from "react";

/**
 * Lets a whole page move out when another one opens. React only does that when
 * nothing of the page is around it. Moving in is up to `animate-page-in`.
 */
export function Leaving({
  waiting = false,
  children,
}: {
  /** Goes at once, to show what it was waiting for. */
  waiting?: boolean;
  children: React.ReactNode;
}) {
  return (
    <ViewTransition default="none" exit={waiting ? "none" : "page"}>
      {children}
    </ViewTransition>
  );
}
