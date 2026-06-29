import { useState } from "react";
import { LogIn, LogOut, Loader2 } from "lucide-react";
import { useAuth } from "../services/auth";

/**
 * Header auth control. Renders nothing unless Firebase is configured, so the
 * local demo is untouched. When enabled it offers Google sign-in / sign-out.
 */
export function AuthButton() {
  const { enabled, user, loading, signInWithGoogle, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!enabled) return null;

  const run = (fn: () => Promise<void>) => {
    setBusy(true);
    void fn().finally(() => setBusy(false));
  };

  if (user) {
    return (
      <button
        onClick={() => run(signOut)}
        disabled={busy}
        aria-label="Sign out"
        title={`Signed in${user.displayName ? ` as ${user.displayName}` : ""} · sign out`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500 ring-1 ring-slate-200 transition hover:text-rose-600 active:scale-95 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <button
      onClick={() => run(signInWithGoogle)}
      disabled={busy || loading}
      aria-label="Sign in with Google"
      className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white transition active:scale-95 disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogIn className="h-3 w-3" />} Sign in
    </button>
  );
}
