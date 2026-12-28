/**
 * The app whose built-in browser asked for the page, or null for a normal
 * browser. Google refuses to sign people in there.
 */
export function inAppBrowser(userAgent: string | null) {
  if (!userAgent) return null;
  if (/\bLine\//.test(userAgent)) return "line";
  return /FBAN|FBAV|Instagram/.test(userAgent) ? "other" : null;
}

/**
 * A link that opens a page in the phone's own browser, or null where the app
 * has no way to do that.
 */
export function externalLink(
  userAgent: string,
  host: string,
  page: `/${string}`,
) {
  if (inAppBrowser(userAgent) === "line") {
    // https://developers.line.biz/en/docs/line-login/using-line-url-scheme/
    return `https://${host}${page}${page.includes("?") ? "&" : "?"}openExternalBrowser=1`;
  }
  if (/Android/.test(userAgent)) {
    return `intent://${host}${page}#Intent;scheme=https;action=android.intent.action.VIEW;end`;
  }
  return null;
}
