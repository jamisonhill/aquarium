// Input-device facts the UI adapts to.
//
// "Touch" means the primary pointer is coarse (a finger): those devices get
// 44pt targets, tap-to-reveal instead of hover, and no keyboard-shortcut
// hints (a phone has no H or F key). A laptop with a touchscreen still has a
// fine primary pointer, so it keeps the desktop treatment.

export function isTouch(): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/** iPhone/iPad, in Safari or in the native app's web view. iPadOS reports
 *  itself as a Mac, so a Mac user agent with touch points counts too. */
export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** A control's label with its keyboard shortcut appended only where a
 *  keyboard is likely ("Feed the fish (F)" on desktop, "Feed the fish" on a phone). */
export function withShortcut(label: string, key: string): string {
  return isTouch() ? label : `${label} (${key})`;
}
