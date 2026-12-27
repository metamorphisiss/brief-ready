/** Pure expiry and content-wiping helpers for share records (shared by server store and tests). */

export function isExpired(expiresAt: string, now = Date.now()): boolean {
  const ts = Date.parse(expiresAt);
  return Number.isNaN(ts) || ts < now;
}

/** Keeps the revoked marker so visitors see "turned off", while wiping all user and client content. */
export function wipeShareContent<
  T extends { revoked: boolean; fromName: string; questions: unknown[]; submissions: unknown[] },
>(share: T): T {
  share.revoked = true;
  share.fromName = "";
  share.questions = [];
  share.submissions = [];
  return share;
}

/** Removes all expired entries from an in-memory share map and returns how many were removed. */
export function purgeExpiredFromMap<T extends { expiresAt: string }>(
  shares: Map<string, T>,
  now = Date.now(),
): number {
  let removed = 0;
  for (const [token, rec] of shares) {
    if (isExpired(rec.expiresAt, now)) {
      shares.delete(token);
      removed++;
    }
  }
  return removed;
}
