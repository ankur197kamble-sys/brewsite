/**
 * Keeps tests and experiments away from the live site's database.
 *
 * Every Neon branch has its own endpoint ("ep-..." in the connection
 * string). The live one is listed here only as a SHA-256 fingerprint, so the
 * address never appears in the code. Scripts that create or delete data call
 * refuseLiveDatabase() and stop if DATABASE_URL points at the live branch.
 *
 * Environments:
 *   .env.local  the Neon "dev" branch: npm run dev, npm test
 *   .env.live   the live database: npm run backup, set-password, create-user
 */
import { createHash } from "node:crypto";

const LIVE_ENDPOINT_FINGERPRINTS = new Set([
  "dcfe13643cc8bf0162bed6ff73211ce710d7d477e6052997562bc872cb76f69b",
]);

/** The Neon endpoint id of a connection string, e.g. "ep-cool-name-123456". */
export function endpointId(databaseUrl) {
  let host;
  try {
    host = new URL(databaseUrl).hostname;
  } catch {
    return null;
  }
  return host.split(".")[0].replace(/-pooler$/, "");
}

export function isLiveDatabase(databaseUrl = process.env.DATABASE_URL) {
  const id = endpointId(databaseUrl ?? "");
  if (!id) return false;
  return LIVE_ENDPOINT_FINGERPRINTS.has(createHash("sha256").update(id).digest("hex"));
}

/** Stops the script if it is about to run against the live database. */
export function refuseLiveDatabase(what) {
  if (!process.env.DATABASE_URL) {
    console.error(`✗ DATABASE_URL is not set, so ${what} cannot run. Run it through npm, which loads .env.local.`);
    process.exit(1);
  }
  if (isLiveDatabase()) {
    console.error(`✗ Refusing to run ${what}: .env.local points at the LIVE database.`);
    console.error('  Put the Neon "dev" branch connection string in .env.local and try again.');
    process.exit(1);
  }
}
