/**
 * Tasteful haptic feedback for touch devices. No-ops silently on desktops or
 * browsers without the Vibration API, so callers can fire-and-forget.
 */
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* vibration unsupported or blocked — ignore */
  }
}
