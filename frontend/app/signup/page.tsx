"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { BrandLoader } from "@/components/layout/BrandLoader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRedirectIfSignedIn } from "@/hooks/useRedirectIfSignedIn";

export default function SignupPage() {
  const router = useRouter();
  const checkingSession = useRedirectIfSignedIn();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [confirmEmail, setConfirmEmail] = useState<boolean>(false);

  async function handleSignup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    // A user without a session means email confirmation is required: show that state (UI only).
    if (data?.user && !data.session) {
      setLoading(false);
      setConfirmEmail(true);
      return;
    }

    router.push("/");
  }

  if (checkingSession) return <BrandLoader label="Checking your session…" />;

  if (confirmEmail) {
    return (
      <AuthLayout title="Check your email" subtitle="One more step to activate your account.">
        <div role="status" className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-lg text-foreground md:text-base">
            Check your email to confirm your account. We sent a link to{" "}
            <span className="break-all font-semibold">{email}</span>. Once confirmed, you can log in.
          </p>
          <Link href="/login" className={buttonVariants({ size: "lg" }) + " w-full"}>
            Go to log in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Start tracking your sales coaching sessions."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSignup} className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="signup-email">Email</Label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="signup-password">Password</Label>
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-base text-danger-fg"
          >
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={loading} className="w-full">
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {loading ? "Creating account..." : "Sign up"}
        </Button>
        <p className="text-base text-text-secondary">
          New accounts start as trainees — your admin assigns you to a trainer.
        </p>
      </form>
    </AuthLayout>
  );
}
