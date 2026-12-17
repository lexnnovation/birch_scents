"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthField } from "./AuthForm";

const MIN_PASSWORD = 6;

/**
 * Step 1: ask Supabase to email a reset link. The reply never says whether
 * an account exists for that email, so the form can't be used to find out.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) return setError("Enter a valid email");
    setError(null);
    setSubmitting(true);

    const { error: apiError } = await createClient().auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);

    // Only a rate limit is worth telling the shopper about; anything else
    // gets the same neutral reply as success.
    if (apiError?.status === 429) {
      return setError("Too many requests. Please wait a few minutes and try again.");
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="text-center">
        <h1 className="font-heading text-2xl font-extrabold">Check your email</h1>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          If an account exists for <strong>{email.trim()}</strong>, we&rsquo;ve sent a link to
          choose a new password. Open it on this device, in this browser.
        </p>
        <Button asChild variant="outline" size="pill" className="mt-6 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="font-heading text-2xl font-extrabold">Forgot your password?</h1>
        <p className="text-muted-foreground mt-1.5 text-sm">
          Enter your email and we&rsquo;ll send you a link to choose a new one.
        </p>
      </div>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
        <AuthField
          id="email"
          label="Email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error ?? undefined}
          autoComplete="email"
        />
        <Button
          type="submit"
          variant="brand"
          size="pill"
          className="mt-2 w-full"
          disabled={submitting}
        >
          {submitting ? "Please wait…" : "Send reset link"}
        </Button>
      </form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        Remembered it?{" "}
        <Link
          href="/login"
          className="text-foreground font-medium underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

type LinkState = "checking" | "ready" | "invalid";

/**
 * Step 2: the emailed link lands here. The Supabase browser client signs the
 * shopper in from the link's code on load; once that session exists they can
 * set a new password. Supabase only accepts the link in the browser that
 * asked for it, and only once, so anything else shows the "invalid" state.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const linkRejected = params.has("error") || hash.has("error");
    // getSession() waits for the client to finish reading the link's code.
    createClient()
      .auth.getSession()
      .then(({ data }) => setLinkState(!linkRejected && data.session ? "ready" : "invalid"));
  }, []);

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError(null);
    const e: typeof errors = {};
    if (form.password.length < MIN_PASSWORD) e.password = `At least ${MIN_PASSWORD} characters`;
    if (form.confirm !== form.password) e.confirm = "Passwords don't match";
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSubmitting(true);
    const { error } = await createClient().auth.updateUser({ password: form.password });
    setSubmitting(false);
    if (error) {
      setFormError(error.message);
      return;
    }
    toast.success("Password updated");
    router.push("/account");
  }

  if (linkState === "checking") {
    return (
      <p className="text-muted-foreground text-center text-sm" role="status">
        Checking your link…
      </p>
    );
  }

  if (linkState === "invalid") {
    return (
      <div className="text-center">
        <h1 className="font-heading text-2xl font-extrabold">This link has expired</h1>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
          Reset links work once, for a limited time, and only in the browser where you asked for
          them. Request a new one and open it on this device.
        </p>
        <Button asChild variant="brand" size="pill" className="mt-6 w-full">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="font-heading text-2xl font-extrabold">Choose a new password</h1>
        <p className="text-muted-foreground mt-1.5 text-sm">
          You&rsquo;ll stay signed in afterwards.
        </p>
      </div>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
        <AuthField
          id="password"
          label="New password"
          type="password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          error={errors.password}
          autoComplete="new-password"
        />
        <AuthField
          id="confirm"
          label="Confirm new password"
          type="password"
          value={form.confirm}
          onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
          error={errors.confirm}
          autoComplete="new-password"
        />
        {formError && (
          <p role="alert" className="text-destructive text-sm">
            {formError}
          </p>
        )}
        <Button
          type="submit"
          variant="brand"
          size="pill"
          className="mt-2 w-full"
          disabled={submitting}
        >
          {submitting ? "Please wait…" : "Update password"}
        </Button>
      </form>
    </div>
  );
}
