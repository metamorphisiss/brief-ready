/**
 * A login anyone may use, shown on the login page. Set DEMO_EMAIL and DEMO_PASSWORD for an account made for this only.
 * Everyone who uses it shares its projects, so projects already in a visitor's browser are never moved into it.
 */
export function demoAccount(env: Record<string, string | undefined> = process.env): { email: string; password: string } | null {
  const email = env.DEMO_EMAIL?.trim();
  const password = env.DEMO_PASSWORD?.trim();
  return email && password ? { email, password } : null;
}

export const isDemoAccount = (email: string | undefined, env?: Record<string, string | undefined>) =>
  !!email && demoAccount(env)?.email.toLowerCase() === email.toLowerCase();

/** Many people use the demo account at once, so its daily AI allowance is larger. */
export const aiCapFor = (email: string | undefined, cap: number, env?: Record<string, string | undefined>) =>
  isDemoAccount(email, env) ? cap * 10 : cap;
