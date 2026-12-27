export type AuthFailure = {
  code?: string;
  status?: number;
  message?: string;
  name?: string;
};

/** Maps a Supabase sign-in error to a clear message without hiding outages or leaking account existence. */
export function signInErrorMessage(error: AuthFailure): string {
  const code = error.code ?? "";
  const status = error.status;
  if (status === 429 || code === "over_request_rate_limit") {
    return "Too many sign-in attempts. Please wait a minute and try again.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(error.message ?? "")) {
    return "Check your email to confirm your account before logging in.";
  }
  if (code === "invalid_credentials" || (status === 400 && /invalid login credentials/i.test(error.message ?? ""))) {
    return "That email and password did not match.";
  }
  return "Could not sign you in right now. Please try again in a moment.";
}

/** Why a reset email was not sent. Supabase reports success for unknown emails, so this does not reveal who has an account. */
export function resetErrorMessage(error: AuthFailure): string {
  if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
    return "Too many attempts. Please wait a minute and try again.";
  }
  return "Could not send the reset link right now. Please try again in a moment.";
}
