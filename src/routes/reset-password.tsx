import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password | Rivaaz (रिवाज़)" },
      { name: "description", content: "Set a new password for your Rivaaz patron account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const searchParams = new URLSearchParams(window.location.search);
    const errDesc =
      hashParams.get("error_description") ||
      searchParams.get("error_description") ||
      hashParams.get("error") ||
      searchParams.get("error");
    if (errDesc) {
      setUrlError("This password recovery link has expired or already been used.");
      setChecking(false);
      return;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setHasSession(Boolean(session));
        setChecking(false);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
      setChecking(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      await supabase.auth.signOut().catch(() => undefined);
      setUpdated(true);
      toast.success("Password updated cleanly. Please sign in with your new password.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-5 py-16 md:py-24">
        {checking ? (
          <p className="py-12 text-center font-display text-2xl text-champagne/80">
            Verifying recovery link…
          </p>
        ) : updated ? (
          <div className="border border-hairline bg-espresso/60 p-6 md:p-8">
            <div className="flex items-center gap-3 text-amber">
              <CheckCircle2 className="h-7 w-7 stroke-[1.5]" />
              <h1 className="font-display text-3xl text-champagne">Password updated</h1>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-champagne/85">
              Your Rivaaz account password has been changed and previous recovery access has been
              closed. Sign in with your new password to continue.
            </p>
            <Button
              type="button"
              variant="gold"
              size="xl"
              className="mt-6 w-full"
              onClick={() => navigate({ to: "/auth" })}
            >
              Sign in with new password
            </Button>
          </div>
        ) : urlError || !hasSession ? (
          <div className="border border-hairline bg-espresso/60 p-6 md:p-8">
            <div className="flex items-center gap-3 text-amber">
              <ShieldAlert className="h-7 w-7 stroke-[1.5]" />
              <h1 className="font-display text-3xl text-champagne">Link expired or invalid</h1>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-champagne/85">
              {urlError ||
                "Open the password recovery link directly from your email inbox. Recovery links expire automatically and can only be used once."}
            </p>
            <Button variant="gold" size="xl" className="mt-6 w-full" asChild>
              <Link to="/auth">Request a new recovery link</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 text-amber">
              <KeyRound className="h-5 w-5" />
              <p className="micro-xs">Account Recovery</p>
            </div>
            <h1 className="display-title mt-3 text-4xl text-champagne md:text-5xl">
              Set a new password
            </h1>
            <p className="mt-2 text-sm text-champagne/80">
              Choose a strong password of at least 8 characters.
            </p>
            <form method="post" onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reset-new-password" className="micro text-champagne/80">
                  New Password * (min 8 characters)
                </label>
                <Input
                  id="reset-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reset-confirm-password" className="micro text-champagne/80">
                  Confirm New Password *
                </label>
                <Input
                  id="reset-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>
              <Button type="submit" variant="gold" size="xl" disabled={busy} className="mt-2">
                {busy ? "Updating password…" : "Update password"}
              </Button>
            </form>
          </>
        )}
      </div>
    </PageShell>
  );
}
