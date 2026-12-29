import { useEffect } from "react";

/** Less than this and a keyboard is probably on the screen. */
const SHORT = 520;

/**
 * Keeps a `fixed` Page above the keyboard. Safari puts the keyboard over the
 * page instead of making it smaller, so the height comes from what can be seen.
 * While someone types on a short screen, `data-typing` hides the menu.
 */
export function useScreen() {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const root = document.documentElement;
    const measure = () => {
      // Zooming in also makes it smaller, but there is no keyboard then.
      const zoomed = seen.scale > 1.01;
      if (!zoomed) root.style.setProperty("--screen", `${seen.height}px`);
      const typing =
        document.activeElement instanceof HTMLTextAreaElement &&
        !document.activeElement.closest("dialog");
      root.toggleAttribute(
        "data-typing",
        typing && !zoomed && seen.height < SHORT,
      );
      // Safari also moves the page up to show the box, which is no longer needed.
      if (typing && !zoomed && seen.offsetTop > 0) scrollTo(0, 0);
    };
    measure();
    seen.addEventListener("resize", measure);
    document.addEventListener("focusin", measure);
    document.addEventListener("focusout", measure);
    return () => {
      seen.removeEventListener("resize", measure);
      document.removeEventListener("focusin", measure);
      document.removeEventListener("focusout", measure);
      root.style.removeProperty("--screen");
      root.removeAttribute("data-typing");
    };
  }, []);
}
