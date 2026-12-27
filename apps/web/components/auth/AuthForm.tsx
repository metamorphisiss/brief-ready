"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

export function AuthForm({
  mode,
  next,
  notice,
}: {
  mode: "login" | "signup";
  next?: string;
  notice?: string;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "login" ? signIn : signUp,
    undefined,
  );
  const isLogin = mode === "login";

  return (
    <div className="w-full max-w-md">
      <h1 className="font-display text-4xl font-bold tracking-tight">
        {isLogin ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-2 text-mute">
        {isLogin
          ? "Log in to see your projects."
          : "Save your projects, history and share links in one private place."}
      </p>

      {notice ? (
        <p role="alert" className="mt-5 rounded-btn bg-lemon px-4 py-3 text-[0.9375rem] font-medium text-ink">
          {notice}
        </p>
      ) : null}

      <form action={action} className="mt-6 flex flex-col gap-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}
        {!isLogin ? <Field label="Your name" name="name" autoComplete="name" placeholder="Suhani" /> : null}
        <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@studio.com" defaultValue={state?.email} key={state?.email ?? "email"} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
          minLength={8}
          hint={isLogin ? undefined : "At least 8 characters."}
        />
        {isLogin ? (
          <Link
            href="/forgot-password"
            className="-mt-2 self-end text-[0.875rem] font-medium text-mute underline underline-offset-4 hover:text-ink"
          >
            Forgot password?
          </Link>
        ) : null}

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
          {pending ? "One moment…" : isLogin ? "Log in" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-[0.9375rem] text-mute">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={isLogin ? "/signup" : "/login"} className="font-semibold text-ink underline underline-offset-4">
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </div>
  );
}
