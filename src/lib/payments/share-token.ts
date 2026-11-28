import "server-only";

import { createHash } from "node:crypto";

/** 32 random bytes encoded as unpadded base64url (the public share capability). */
export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isValidShareToken(token: string): boolean {
  return SHARE_TOKEN_PATTERN.test(token);
}

/** SHA-256 hex digest of a share token, matching the p_token_hash RPC arguments. */
export function hashShareToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
