/**
 * Removes real people's data from the Neon "preview" branch.
 *
 * The preview branch is a copy of the live database ("Reset from parent"),
 * and Vercel previews of pull requests read it. Run this after every reset:
 *
 *   npm run scrub:preview              # shows what would change
 *   npm run scrub:preview -- --apply   # makes the change
 *
 * It replaces customer names and phone numbers with fake ones, clears order
 * notes and device fingerprints, signs out every session, clears login
 * attempts, and disables every copied staff login (new email, unusable
 * password). Menus, photos, tables and order totals are kept, so previews
 * still look real.
 *
 * It runs only against the preview branch: it refuses the live database and
 * any endpoint not listed in scripts/lib/live-guard.mjs as the preview one.
 * .env.preview (git-ignored) holds the preview connection string.
 *
 * To sign in to a preview afterwards, make a throwaway account there:
 *   node --env-file=.env.preview scripts/create-user.mjs <email> <password> [cafeId]
 */
import { neon } from "@neondatabase/serverless";
import { endpointId, isLiveDatabase, isPreviewDatabase } from "./lib/live-guard.mjs";

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) fail("DATABASE_URL is not set. Run it with: npm run scrub:preview");
if (isLiveDatabase(url)) fail("Refusing: this is the LIVE database. Nothing was changed.");
if (!isPreviewDatabase(url)) {
  fail(
    `Refusing: endpoint ${endpointId(url)} is not the known preview branch. ` +
      "Nothing was changed. If the preview branch was recreated, add its " +
      "fingerprint in scripts/lib/live-guard.mjs.",
  );
}

const apply = process.argv.includes("--apply");
const sql = neon(url);

const [before] = await sql`
  select
    (select count(*)::int from orders) as orders,
    (select count(*)::int from orders where customer_phone is not null) as order_phones,
    (select count(*)::int from loyalty_cards) as loyalty_cards,
    (select count(*)::int from users) as users,
    (select count(*)::int from users where password_hash not like 'disabled:%') as usable_logins,
    (select count(*)::int from sessions) as sessions,
    (select count(*)::int from login_attempts) as login_attempts`;

console.log(`Preview branch (${endpointId(url)})`);
console.log(`  orders: ${before.orders} (${before.order_phones} with a phone number)`);
console.log(`  loyalty cards: ${before.loyalty_cards}`);
console.log(`  staff accounts: ${before.users} (${before.usable_logins} can still sign in)`);
console.log(`  sessions: ${before.sessions}, login attempts: ${before.login_attempts}`);

if (!apply) {
  console.log("\nNothing changed. Run again with --apply to scrub these.");
  process.exit(0);
}

// One transaction: either everything is scrubbed or nothing is.
// Each real phone number gets one fake number, so an order and its loyalty
// card still match. Cards are renamed through an "x" prefix first, so a fake
// number can never clash with a real one still waiting to be renamed.
await sql.transaction([
  sql`create temp table phone_map on commit drop as
      select phone, '919' || lpad(row_number() over (order by phone)::text, 9, '0') as fake
      from (
        select customer_phone as phone from orders where customer_phone is not null
        union
        select phone from loyalty_cards
      ) phones`,
  sql`update loyalty_cards l set phone = 'x' || m.fake, updated_at = now()
      from phone_map m where l.phone = m.phone`,
  sql`update loyalty_cards set phone = substr(phone, 2) where phone like 'x%'`,
  sql`update orders o set customer_phone = m.fake
      from phone_map m where o.customer_phone = m.phone`,
  sql`update orders set
        customer_name = 'Test customer ' || id,
        note = null,
        client_hash = null,
        device_hash = null`,
  sql`delete from sessions`,
  sql`delete from login_attempts`,
  sql`update users set
        email = 'staff-' || id || '@preview.invalid',
        password_hash = 'disabled:preview-copy',
        updated_at = now()`,
]);

const [after] = await sql`
  select
    (select count(*)::int from orders where customer_name not like 'Test customer %') as real_names,
    (select count(*)::int from orders where customer_phone is not null
       and customer_phone not like '919000%') as real_order_phones,
    (select count(*)::int from users where password_hash not like 'disabled:%') as usable_logins,
    (select count(*)::int from sessions) as sessions`;

if (after.real_names || after.real_order_phones || after.usable_logins || after.sessions) {
  fail(`Scrub incomplete: ${JSON.stringify(after)}`);
}
console.log("\n✓ Preview branch scrubbed: fake names and numbers, no sessions, no usable staff logins.");
