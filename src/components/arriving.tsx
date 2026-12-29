import { Suspense } from "react";
import { Loading } from "./state-screen";

/** Suspense for the main content of a page, which moves in once it is there. */
export function Arriving({
  fallback = <Loading />,
  children,
}: {
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <div className="contents motion-safe:[&>:not(dialog)]:animate-page-in">
        {children}
      </div>
    </Suspense>
  );
}
