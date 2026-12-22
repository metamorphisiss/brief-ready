"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signInWithGoogle, signUp, type AuthState } from "@/app/(auth)/actions";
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
        <p role="alert" className="mt-5 rounded-btn bg-lemon px-4 py-3 text-[15px] font-medium text-ink">
          {notice}
        </p>
      ) : null}

      <form action={signInWithGoogle} className="mt-6">
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <GoogleMark />
          Continue with Google
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-sm text-mute">
        <span className="h-px flex-1 bg-line" />
        or use email
        <span className="h-px flex-1 bg-line" />
      </div>

      <form action={action} className="flex flex-col gap-4">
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

        {state?.error ? (
          <p role="alert" className="text-[15px] font-medium text-watermelon-text">
            {state.error}
          </p>
        ) : null}
        {state?.message ? (
          <p role="status" className="rounded-btn bg-[var(--chip-confirmed-bg)] px-4 py-3 text-[15px] font-medium text-[var(--chip-confirmed-fg)]">
            {state.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" disabled={pending} className="mt-1 w-full">
          {pending ? "One moment…" : isLogin ? "Log in" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-[15px] text-mute">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={isLogin ? "/signup" : "/login"} className="font-semibold text-ink underline underline-offset-4">
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6-4.5H2.4v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M6 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.4a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.4 7.1L6 9.9c.8-2.6 3.2-4.5 6-4.5z" />
    </svg>
  );
}
