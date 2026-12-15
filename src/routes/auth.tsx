import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Info, Mail, ShieldAlert } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Delhi NCR",
  "Gujarat",
  "Haryana",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "West Bengal",
  "Other State / UT",
] as const;

function formatAuthError(err: unknown, fallback: string): string {
  const status = (err as { status?: number } | null)?.status;
  const msg = err instanceof Error ? err.message : "";
  if (status === 429 || /rate limit|too many requests/i.test(msg)) {
    return "Too many attempts. Please wait a few minutes before trying again.";
  }
  return msg || fallback;
}

const WARDROBE_PREFERENCES = [
  { value: "everyday", label: "Everyday Handlooms & Cottons" },
  { value: "royal", label: "Royal Bridal & Heirloom Silk" },
  { value: "gifting", label: "Occasions & Gifting" },
  { value: "all", label: "Explore All Collections" },
] as const;

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => {
    const r = s["redirect"];
    return {
      redirect:
        typeof r === "string" &&
        r.startsWith("/") &&
        !r.startsWith("//") &&
        !r.startsWith("/\\") &&
        !/[\r\n]/.test(r)
          ? r
          : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Sign in | Rivaaz (रिवाज़)" },
      { name: "description", content: "Sign in or create your Rivaaz account." },
      { property: "og:title", content: "Sign in | Rivaaz (रिवाज़)" },
      { property: "og:description", content: "Sign in or create your Rivaaz account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);

  // Core fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Detailed e-commerce profile fields
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState<string>("Karnataka");
  const [pincode, setPincode] = useState("");
  const [preference, setPreference] = useState<string>("all");

  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  // States for verification flow & OAuth diagnostics
  const [emailConfirmationPending, setEmailConfirmationPending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [showGoogleDialog, setShowGoogleDialog] = useState(false);

  const done = () => navigate({ href: redirect ?? "/" });

  const handleResendConfirmation = async () => {
    if (!pendingEmail) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      toast.success("Confirmation link resent! Please check your inbox and spam folder.");
    } catch (err) {
      toast.error(formatAuthError(err, "Failed to resend confirmation email."));
    } finally {
      setResending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${redirect ?? "/"}`,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      if (data?.url) {
        // Probe whether Google OAuth credentials are configured on this Supabase project
        try {
          const probe = await fetch(data.url, { method: "GET" });
          if (probe.status === 400) {
            const body = await probe.json().catch(() => ({}));
            if (
              body?.msg?.includes("missing OAuth secret") ||
              body?.error_code === "validation_failed"
            ) {
              setShowGoogleDialog(true);
              return;
            }
          }
          window.location.href = data.url;
        } catch {
          // In case of strict network redirect or CORS, redirect directly
          window.location.href = data.url;
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Google authentication error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-5 py-16 md:py-24">
        {emailConfirmationPending ? (
          <div className="border border-hairline bg-espresso/60 p-6 md:p-8">
            <div className="flex items-center gap-3 text-amber">
              <Mail className="h-7 w-7 stroke-[1.5]" />
              <h2 className="font-display text-3xl text-champagne">Confirm your email</h2>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-champagne/80">
              We have dispatched a verification email to:
            </p>
            <p className="mt-1 font-mono text-sm font-medium text-ivory">{pendingEmail}</p>

            <div className="mt-6 flex flex-col gap-2 rounded border border-hairline/60 bg-mocha/40 p-4 text-xs text-champagne/80">
              <div className="flex items-start gap-2 text-champagne">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
                <span className="font-medium text-champagne">Email not arriving?</span>
              </div>
              <p>
                1. Please check your <strong>Spam / Promotions</strong> folder.
              </p>
              <p>
                2. Verification emails can take 1–2 minutes to arrive. Wait a moment and click{" "}
                <strong>Resend confirmation email</strong> below if needed.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <Button
                type="button"
                variant="gold"
                size="xl"
                disabled={resending}
                onClick={handleResendConfirmation}
              >
                {resending ? "Resending link…" : "Resend confirmation email"}
              </Button>
              <Button
                type="button"
                variant="hairline"
                size="xl"
                onClick={() => {
                  setEmailConfirmationPending(false);
                  setMode("in");
                  setEmail(pendingEmail);
                }}
              >
                Return to Sign in
              </Button>
            </div>
          </div>
        ) : resetSentEmail ? (
          <div className="border border-hairline bg-espresso/60 p-6 md:p-8">
            <div className="flex items-center gap-3 text-amber">
              <CheckCircle2 className="h-7 w-7 stroke-[1.5]" />
              <h1 className="font-display text-3xl text-champagne">Check your email</h1>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-champagne/85">
              If an account exists for <strong className="text-ivory">{resetSentEmail}</strong>, a
              password recovery link has been sent. Links expire automatically and can only be used
              once.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Button
                type="button"
                variant="gold"
                size="xl"
                onClick={() => {
                  setResetSentEmail(null);
                  setMode("in");
                }}
              >
                Back to Sign in
              </Button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="display-title text-4xl text-champagne md:text-5xl">
              {mode === "in"
                ? "Welcome back"
                : mode === "forgot"
                  ? "Reset password"
                  : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-champagne/80">
              {mode === "in"
                ? "Sign in to track orders, manage saved drapes, and access exclusive previews."
                : mode === "forgot"
                  ? "Enter your registered email address and we'll send a single-use recovery link."
                  : "Join Rivaaz (रिवाज़) for bespoke saree curation, member rewards, and seamless checkout."}
            </p>

            <form
              method="post"
              className="mt-8 flex flex-col gap-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  if (mode === "forgot") {
                    const cleanEmail = email.trim().toLowerCase();
                    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
                      redirectTo: `${window.location.origin}/reset-password`,
                    });
                    // Only surface rate-limit errors; avoid disclosing whether an email is registered.
                    if (
                      error &&
                      ((error as { status?: number }).status === 429 ||
                        /rate limit|too many requests/i.test(error.message ?? ""))
                    ) {
                      throw error;
                    }
                    setResetSentEmail(cleanEmail);
                    return;
                  }

                  if (mode === "in") {
                    const { error } = await supabase.auth.signInWithPassword({
                      email: email.trim().toLowerCase(),
                      password,
                    });
                    if (error) {
                      if (error.message.toLowerCase().includes("email not confirmed")) {
                        setPendingEmail(email.trim().toLowerCase());
                        setEmailConfirmationPending(true);
                        throw new Error(
                          "Your account is registered but requires email confirmation. Click below to verify or resend the link.",
                        );
                      }
                      throw error;
                    }
                    toast.success("Welcome back!");
                    done();
                  } else {
                    const cleanPhone = phone ? phone.replace(/[^\d+]/g, "").trim() : "";
                    const { data, error } = await supabase.auth.signUp({
                      email: email.trim().toLowerCase(),
                      password,
                      options: {
                        emailRedirectTo: `${window.location.origin}${redirect ?? "/"}`,
                        data: {
                          full_name: name.trim(),
                          phone: cleanPhone,
                          age: age ? Number(age) : null,
                          city: city.trim(),
                          state,
                          pincode: pincode.trim(),
                          wardrobe_preference: preference,
                        },
                      },
                    });
                    if (error) throw error;

                    if (data?.session) {
                      // Attempt to sync phone and name to public.profiles if session is active
                      try {
                        if (data.user?.id) {
                          await supabase
                            .from("profiles")
                            .update({
                              full_name: name.trim(),
                              phone: cleanPhone,
                            })
                            .eq("id", data.user.id);
                        }
                      } catch {
                        // Profile trigger already creates it
                      }
                      toast.success("Account created successfully!");
                      done();
                    } else {
                      setPendingEmail(email.trim().toLowerCase());
                      setEmailConfirmationPending(true);
                      toast.info("Account registered! Please check your email for confirmation.");
                    }
                  }
                } catch (err) {
                  toast.error(formatAuthError(err, "Something went wrong."));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {mode === "up" && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-name" className="micro text-champagne/80">
                      Full Name *
                    </label>
                    <Input
                      id="auth-name"
                      name="full_name"
                      aria-label="Full name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Priyadarshini Rao"
                      required
                      className="rounded-none border-hairline bg-transparent"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-phone" className="micro text-champagne/80">
                        Mobile Number *
                      </label>
                      <Input
                        id="auth-phone"
                        name="phone"
                        type="tel"
                        aria-label="Mobile Number"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        required
                        className="rounded-none border-hairline bg-transparent"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-age" className="micro text-champagne/80">
                        Age (Years)
                      </label>
                      <Input
                        id="auth-age"
                        name="age"
                        type="number"
                        min="16"
                        max="105"
                        aria-label="Age"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="e.g. 28"
                        className="rounded-none border-hairline bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-city" className="micro text-champagne/80">
                        City / Town *
                      </label>
                      <Input
                        id="auth-city"
                        name="city"
                        aria-label="City"
                        autoComplete="address-level2"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Bengaluru"
                        required
                        className="rounded-none border-hairline bg-transparent"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-state" className="micro text-champagne/80">
                        State *
                      </label>
                      <select
                        id="auth-state"
                        name="state"
                        aria-label="State"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        className="h-10 rounded-none border border-hairline bg-espresso px-3 text-sm text-champagne focus:border-amber focus:outline-none"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st} className="bg-espresso text-champagne">
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="auth-pincode" className="micro text-champagne/80">
                        PIN Code *
                      </label>
                      <Input
                        id="auth-pincode"
                        name="pincode"
                        maxLength={6}
                        pattern="[0-9]{6}"
                        aria-label="PIN Code"
                        autoComplete="postal-code"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="e.g. 560001"
                        required
                        className="rounded-none border-hairline bg-transparent"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="auth-preference" className="micro text-champagne/80">
                      Primary Saree Preference
                    </label>
                    <select
                      id="auth-preference"
                      name="wardrobe_preference"
                      aria-label="Primary Saree Preference"
                      value={preference}
                      onChange={(e) => setPreference(e.target.value)}
                      className="h-10 rounded-none border border-hairline bg-espresso px-3 text-sm text-champagne focus:border-amber focus:outline-none"
                    >
                      {WARDROBE_PREFERENCES.map((wp) => (
                        <option
                          key={wp.value}
                          value={wp.value}
                          className="bg-espresso text-champagne"
                        >
                          {wp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-email" className="micro text-champagne/80">
                  Email Address *
                </label>
                <Input
                  id="auth-email"
                  name="email"
                  type="email"
                  aria-label="Email address"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  required
                  className="rounded-none border-hairline bg-transparent"
                />
              </div>

              {mode !== "forgot" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="auth-password" className="micro text-champagne/80">
                      Password * {mode === "up" && "(min 8 characters)"}
                    </label>
                    {mode === "in" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setResetSentEmail(null);
                        }}
                        className="micro-xs inline-flex min-h-11 items-center px-1 text-amber underline-offset-4 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <Input
                    id="auth-password"
                    name="password"
                    type="password"
                    aria-label="Password"
                    autoComplete={mode === "in" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    className="rounded-none border-hairline bg-transparent"
                  />
                </div>
              )}

              <Button
                type="submit"
                variant="gold"
                size="xl"
                disabled={busy}
                className="mt-2 tracking-[0.1em]"
              >
                {busy
                  ? mode === "in"
                    ? "Signing in…"
                    : mode === "forgot"
                      ? "Sending link…"
                      : "Creating account…"
                  : mode === "in"
                    ? "Sign in"
                    : mode === "forgot"
                      ? "Send reset link"
                      : "Complete Registration"}
              </Button>
            </form>

            {mode !== "forgot" && (
              <>
                <div className="relative my-6 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-hairline" />
                  </div>
                  <span className="relative bg-background px-4 font-sans text-xs uppercase tracking-widest text-champagne/80">
                    Or
                  </span>
                </div>

                <Button
                  type="button"
                  variant="hairline"
                  size="xl"
                  disabled={busy}
                  className="w-full"
                  onClick={handleGoogleSignIn}
                >
                  Continue with Google
                </Button>
              </>
            )}

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                className="micro-xs inline-flex min-h-11 items-center px-3 text-champagne/85 underline-offset-4 hover:underline"
                onClick={() => {
                  setMode(mode === "in" ? "up" : "in");
                  setEmailConfirmationPending(false);
                  setResetSentEmail(null);
                }}
              >
                {mode === "in"
                  ? "New here? Create an account"
                  : mode === "forgot"
                    ? "Back to Sign in"
                    : "Already have an account? Sign in"}
              </button>
            </div>
          </>
        )}

        {/* Google OAuth Configuration Guide Dialog */}
        <Dialog open={showGoogleDialog} onOpenChange={setShowGoogleDialog}>
          <DialogContent className="border-hairline bg-espresso text-champagne sm:max-w-lg">
            <DialogHeader>
              <div className="flex items-center gap-2 text-amber">
                <ShieldAlert className="h-5 w-5" />
                <DialogTitle className="font-display text-2xl text-champagne">
                  Google Sign-In Setup Required
                </DialogTitle>
              </div>
              <DialogDescription className="text-champagne/85">
                Google OAuth is currently not activated on this Supabase project.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-3 py-2 text-xs leading-relaxed text-champagne/85">
              <p>To enable Google Sign-In for your store:</p>
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>
                  Open your <strong>Google Cloud Console</strong> and create an OAuth 2.0 Web Client
                  ID.
                </li>
                <li>
                  Add your Supabase redirect URI (e.g.{" "}
                  <code className="text-ivory">
                    https://&lt;your-project&gt;.supabase.co/auth/v1/callback
                  </code>
                  ).
                </li>
                <li>
                  In your <strong>Supabase Dashboard</strong>, navigate to{" "}
                  <strong>Authentication &gt; Providers &gt; Google</strong>.
                </li>
                <li>Toggle on Google, paste your Client ID and Client Secret, and save.</li>
              </ol>
              <p className="mt-1 text-champagne/80">
                In the meantime, you can seamlessly sign in or register using{" "}
                <strong>Email &amp; Password</strong> below.
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={() => setShowGoogleDialog(false)}
              >
                Continue with Email
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PageShell>
  );
}
