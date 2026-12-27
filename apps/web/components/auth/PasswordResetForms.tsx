"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, updatePassword, type AuthState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, undefined);

  return (
    <div className="w-full max-w-md">
      <h1 className="font-display text-4xl font-bold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-mute">Enter your email and we&apos;ll send you a link to set a new password.</p>

      <form action={action} className="mt-6 flex flex-col gap-4">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@studio.com"
          defaultValue={state?.email}
          key={state?.email ?? "email"}
        />

        {state?.error ? (
          <p role="alert" className="text-[0.9375rem] font-medium text-watermelon-text">
            {state.error}
          </p>
        ) : null}
        {state?.message ? (
          <p role="status" className="rounded-btn bg-[var(--chip-confirmed-bg)] px-4 py-3 text-[0.9375rem] font-medium text-[var(--chip-confirmed-fg)]">
            {state.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" disabled={pending} className="mt-1 w-full">
          {pending ? "Sending…" : "Send reset link"}
        </Button>
      </form>

      <p className="mt-6 text-[0.9375rem] text-mute">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
          Log in
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, undefined);

  return (
    <div className="w-full max-w-md">
      <h1 className="font-display text-4xl font-bold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-mute">Use at least 8 characters.</p>

      <form action={action} className="mt-6 flex flex-col gap-4">
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
        />
        <Field
          label="Confirm new password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
        />

        {state?.error ? (
          <p role="alert" className="text-[0.9375rem] font-medium text-watermelon-text">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" disabled={pending} className="mt-1 w-full">
          {pending ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </div>
  );
}
