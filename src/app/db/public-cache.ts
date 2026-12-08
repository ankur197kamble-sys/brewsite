import { revalidateTag, unstable_cache } from "next/cache";
import { getCafe } from "@/app/db/cafe";
import { getPublishedGallery } from "@/app/db/gallery";
import { getMenu } from "@/app/db/menu";
import { getPublishedOffers } from "@/app/db/offers";
import type { DbCafe } from "@/app/lib/site-cafe";

/**
 * Cached reads for what the public website and customer app show: café
 * details, menu, gallery and offers. Each visit is then served from the
 * cache instead of the database, which keeps pages fast and makes a flood of
 * visits cheap.
 *
 * Every dashboard route that changes this content calls
 * refreshPublicContent(cafeId) after a successful save, so customers see the
 * change on their next page load. Changes made outside the app (scripts, the
 * Neon console) show up within PUBLIC_CACHE_SECONDS.
 *
 * Never cache orders, order status, stamps, tables, logins or anything in
 * the dashboard: those must always be live. Offers are cached whole and
 * filtered by date at render time, so an offer still starts and ends on
 * time.
 *
 * `next dev` skips the cache, so local edits and the test suites always see
 * the database directly.
 */

const PUBLIC_CACHE_SECONDS = 300;
const useCache = process.env.NODE_ENV === "production";

export function publicContentTag(cafeId: number): string {
  return `public-content-${cafeId}`;
}

function cachedFor<T>(name: string, cafeId: number, load: () => Promise<T>): Promise<T> {
  if (!useCache) return load();
  return unstable_cache(load, ["public-content", name, String(cafeId)], {
    tags: [publicContentTag(cafeId)],
    revalidate: PUBLIC_CACHE_SECONDS,
  })();
}

/**
 * The cache stores plain JSON, so cached values must not hold Dates. The café,
 * menu, gallery and offer views are all plain text and numbers (offer dates
 * are "YYYY-MM-DD" strings).
 */
export function getCachedCafe(cafeId: number): Promise<DbCafe | null> {
  return cachedFor("cafe", cafeId, async () => (await getCafe(cafeId)) ?? null);
}

export function getCachedMenu(cafeId: number) {
  return cachedFor("menu", cafeId, () => getMenu(cafeId));
}

export function getCachedGallery(cafeId: number) {
  return cachedFor("gallery", cafeId, () => getPublishedGallery(cafeId));
}

export function getCachedOffers(cafeId: number) {
  return cachedFor("offers", cafeId, () => getPublishedOffers(cafeId));
}

/**
 * Drops the café's cached public content right away: the next visitor gets
 * fresh data, never the old version. Call after every successful dashboard
 * change to café details, menu, gallery or offers.
 */
export function refreshPublicContent(cafeId: number): void {
  revalidateTag(publicContentTag(cafeId), { expire: 0 });
}
