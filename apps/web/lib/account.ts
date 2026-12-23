/**
 * Which signed-in account this tab belongs to. Projects and settings live in the browser, so every
 * storage key carries the account id: two people on one browser never see each other's.
 */
let accountId: string | null = null;

export function setAccount(id: string | null) {
  accountId = id;
}

/** Without an account (sign-in not set up), the plain key is used. */
export const accountKey = (base: string) => (accountId ? `${base}:${accountId}` : base);
