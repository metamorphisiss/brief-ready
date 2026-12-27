import assert from "node:assert/strict";
import { test } from "node:test";
import { resetErrorMessage, signInErrorMessage } from "./authError.ts";

test("reports wrong credentials when Supabase rejects the email or password", () => {
  assert.equal(signInErrorMessage({ code: "invalid_credentials", status: 400 }), "That email and password did not match.");
  assert.equal(
    signInErrorMessage({ status: 400, message: "Invalid login credentials" }),
    "That email and password did not match.",
  );
});

test("reports unconfirmed email separately", () => {
  assert.equal(
    signInErrorMessage({ code: "email_not_confirmed", status: 400 }),
    "Check your email to confirm your account before logging in.",
  );
});

test("reports rate limits separately", () => {
  assert.equal(
    signInErrorMessage({ status: 429 }),
    "Too many sign-in attempts. Please wait a minute and try again.",
  );
  assert.equal(
    signInErrorMessage({ code: "over_request_rate_limit", status: 400 }),
    "Too many sign-in attempts. Please wait a minute and try again.",
  );
});

test("does not blame the password during outages or network errors", () => {
  const outage = "Could not sign you in right now. Please try again in a moment.";
  assert.equal(signInErrorMessage({ status: 500, message: "Internal server error" }), outage);
  assert.equal(signInErrorMessage({ status: 503, message: "Service unavailable" }), outage);
  assert.equal(signInErrorMessage({ status: 0, name: "AuthRetryableFetchError", message: "fetch failed" }), outage);
  assert.equal(signInErrorMessage({}), outage);
});

test("a reset email that was not sent is reported, with rate limits named", () => {
  const failed = "Could not send the reset link right now. Please try again in a moment.";
  assert.equal(resetErrorMessage({ status: 500 }), failed);
  assert.equal(resetErrorMessage({}), failed);
  assert.equal(resetErrorMessage({ status: 429 }), "Too many attempts. Please wait a minute and try again.");
});
