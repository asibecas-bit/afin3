export function safeAuthRedirect(target?: string) {
  if (!target) return "/descubrir";
  try {
    const url = new URL(target, "http://x");
    if (target.startsWith("/") && !target.startsWith("//")) return url.pathname + url.search;
    if (typeof window !== "undefined" && url.origin === window.location.origin)
      return url.pathname + url.search;
  } catch {
    /* Invalid and external targets use the app default. */
  }
  return "/descubrir";
}
