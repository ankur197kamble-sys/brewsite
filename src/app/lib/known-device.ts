import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { secretHash } from "@/app/lib/secret-hash";

/**
 * Remembers that this browser has signed in to an account before, so a
 * stranger who floods that account with wrong passwords from many networks
 * cannot lock its owner out. The cookie holds only an expiry and a signature
 * over the email and that expiry; it is not a login and reveals nothing.
 *
 * A known device still has the tight per-network guessing limit; it only
 * skips the account-wide ceiling and the shared-network limit, which a
 * stranger could otherwise fill up.
 */
export const KNOWN_DEVICE_COOKIE = "brewsite_known_device";
const KNOWN_DEVICE_DAYS = 90;

function signature(email: string, expires: number): string {
  return secretHash(`known-device:${email}|${expires}`);
}

/** Marks this browser as known for `email` after a successful sign-in. */
export async function rememberKnownDevice(email: string): Promise<void> {
  const expires = Date.now() + KNOWN_DEVICE_DAYS * 24 * 60 * 60 * 1000;
  (await cookies()).set(KNOWN_DEVICE_COOKIE, `${expires}.${signature(email, expires)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    expires: new Date(expires),
  });
}

/** True if this browser signed in to `email` before and the mark has not expired. */
export async function isKnownDevice(email: string): Promise<boolean> {
  const value = (await cookies()).get(KNOWN_DEVICE_COOKIE)?.value ?? "";
  const match = /^(\d{13})\.([0-9a-f]{64})$/.exec(value);
  if (!match) return false;
  const expires = Number(match[1]);
  if (!(expires > Date.now())) return false;
  const expected = Buffer.from(signature(email, expires), "hex");
  return timingSafeEqual(Buffer.from(match[2], "hex"), expected);
}
