"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/safeNext";
import { createClient } from "@/lib/supabase/server";

/** `email` is echoed back so a failed submit does not clear the field. */
export type AuthState = { error?: string; message?: string; email?: string } | undefined;

const NOT_CONFIGURED =
  "Sign-in is not set up yet. Add the Supabase URL and publishable key to apps/web/.env.local.";

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});

async function origin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL;
  if (configured) {
    try {
      const u = new URL(configured);
      if (u.protocol === "http:" || u.protocol === "https:") return u.origin;
    } catch {
      // fall through to host header check
    }
  }

  const h = await headers();
  const rawHost = h.get("host")?.trim() ?? "localhost:3000";
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost);
  const protoHeader = h.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const proto = protoHeader === "https" || !isLocal ? "https" : "http";

  const allowlist = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const forwardedHost = h.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host =
    forwardedHost && (forwardedHost === rawHost || allowlist.includes(`${proto}://${forwardedHost}`))
      ? forwardedHost
      : rawHost;

  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: String(formData.get("email") ?? "") };

  const supabase = await createClient();
  if (!supabase) return { error: NOT_CONFIGURED, email: parsed.data.email };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "That email and password did not match.", email: parsed.data.email };

  const next = formData.get("next");
  redirect(safeNext(typeof next === "string" ? next : null));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email: String(formData.get("email") ?? "") };

  const supabase = await createClient();
  if (!supabase) return { error: NOT_CONFIGURED, email: parsed.data.email };

  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback`,
      data: { name, needs_setup: true },
    },
  });
  if (error) return { error: error.message, email: parsed.data.email };
  if (data.session) redirect("/home");
  return { message: "Check your email to confirm your account, then log in." };
}

/** The one-time setup screen is done: do not send this account there again. */
export async function finishSetup() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.updateUser({ data: { needs_setup: false } });
  redirect("/home");
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}
