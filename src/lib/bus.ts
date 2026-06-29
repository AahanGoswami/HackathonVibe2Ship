/**
 * Lightweight, dependency-free global event bus built on window CustomEvents.
 * Lets any module fire toasts or open the command palette without prop-drilling
 * or a React context — handlers live in <Toaster /> and <CommandPalette />.
 */

export type ToastKind = "points" | "badge" | "success" | "info";

export interface ToastInput {
  title: string;
  message?: string;
  kind?: ToastKind;
  /** trigger a celebratory confetti burst alongside the toast */
  celebrate?: boolean;
}

export const TOAST_EVENT = "civiclens:toast";
export const COMMAND_EVENT = "civiclens:open-command";

/** Fire a toast notification from anywhere in the app. */
export function toast(input: ToastInput): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastInput>(TOAST_EVENT, { detail: input }));
}

/** Open the ⌘K command palette programmatically (e.g. from a header button). */
export function openCommandPalette(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(COMMAND_EVENT));
}
