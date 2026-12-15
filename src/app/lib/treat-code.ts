import { secretHash } from "@/app/lib/secret-hash";

/**
 * A 6-digit code that proves the customer holds a collected order on this
 * loyalty card. Only the phone that placed the order has its link, so only
 * that phone can show the code; staff type it in before handing over a
 * treat. Saying a mobile number out loud is no longer enough.
 *
 * Derived from the order's secret link with a server-only secret, so it
 * cannot be worked out from the number or the order number.
 */
export function treatCode(cafeId: number, orderToken: string): string {
  const hash = secretHash(`treat-code:${cafeId}|${orderToken}`);
  return String(parseInt(hash.slice(0, 12), 16) % 1_000_000).padStart(6, "0");
}

/** The digits of a typed code ("123 456" → "123456"), or null if not 6 digits. */
export function normalizeTreatCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}
