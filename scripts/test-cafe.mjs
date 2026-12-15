/**
 * End-to-end check of the café details API against a running dev server.
 *
 * Usage (with `npm run dev` already running):
 *   npm run test:cafe
 *
 * Works only on two throwaway "[test] …" cafés, deleted afterwards.
 */
import { neon } from "@neondatabase/serverless";
import { call, check, createTenant, expectStatus, finish, section, tag } from "./lib/harness.mjs";

const sql = neon(process.env.DATABASE_URL);

const base = {
  name: "Test Café",
  tagline: "A tagline",
  story: "A story",
  storySecondary: "More story",
  phone: "+91 98765 43210",
  whatsapp: "919876543210",
  instagram: "https://instagram.com/example",
  mapsUrl: "https://maps.google.com/?q=example",
  address: ["Shop 1", "Some Road", ""],
  heroImage: "",
  hours: ["Mon — Sun · 9am — 9pm"],
};

async function getCafe(cookie) {
  return (await call("GET", "/api/cafe", { cookie })).json?.data;
}

async function main() {
  section("Unauthenticated");
  expectStatus("GET /api/cafe → 401", await call("GET", "/api/cafe"), 401);
  expectStatus("POST /api/cafe → 401", await call("POST", "/api/cafe", { body: base }), 401);

  const a = await createTenant("Cafe A");
  const b = await createTenant("Cafe B");

  section("Validation (café A)");
  expectStatus("missing name → 400", await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, name: " " } }), 400);
  expectStatus("hero image from a disallowed host → 400", await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, heroImage: "https://evil.example.com/x.jpg" } }), 400);
  for (const [label, value] of [["javascript: link", "javascript:alert(1)"], ["data: link", "data:text/html,<b>x</b>"], ["plain text", "my insta page"]]) {
    expectStatus(`Instagram as a ${label} → 400`, await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, instagram: value } }), 400);
    expectStatus(`Maps URL as a ${label} → 400`, await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, mapsUrl: value } }), 400);
  }
  expectStatus("story over 5000 characters → 400", await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, story: "x".repeat(5001) } }), 400);
  expectStatus("tagline that isn't text → 400", await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, tagline: { html: "<script>" } } }), 400);

  section("Saving details (café A)");
  let result = await call("POST", "/api/cafe", {
    cookie: a.cookie,
    body: { ...base, name: tag("A"), highlights: "Fresh brews · Comfort bites", foundedYear: 2021 },
  });
  expectStatus("save → 200", result, 200);
  let cafe = await getCafe(a.cookie);
  check("highlights saved", cafe?.highlights === "Fresh brews · Comfort bites");
  check("founded year saved", cafe?.foundedYear === 2021);
  check("blank address lines dropped", cafe?.address === JSON.stringify(["Shop 1", "Some Road"]), cafe?.address);
  check("https Instagram link saved", cafe?.instagram === "https://instagram.com/example", cafe?.instagram);

  await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, name: tag("A"), mapsUrl: "http://maps.google.com/?q=x" } });
  cafe = await getCafe(a.cookie);
  check("http:// Maps link is upgraded to https://", cafe?.mapsUrl === "https://maps.google.com/?q=x", cafe?.mapsUrl);

  await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, name: tag("A"), foundedYear: 2021 } });
  cafe = await getCafe(a.cookie);
  check("omitting highlights leaves it unchanged", cafe?.highlights === "Fresh brews · Comfort bites", cafe?.highlights);

  for (const [label, year] of [["null", null], ["0", 0], ["a far-future year", 3000], ["a non-integer", 2020.5]]) {
    await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, name: tag("A"), foundedYear: year } });
    cafe = await getCafe(a.cookie);
    check(`founded year ${label} is stored as unknown`, cafe?.foundedYear === null, String(cafe?.foundedYear));
  }

  await call("POST", "/api/cafe", {
    cookie: a.cookie,
    body: { ...base, name: tag("A"), highlights: "", address: ["", " "], hours: [] },
  });
  cafe = await getCafe(a.cookie);
  check("empty highlights clears it", cafe?.highlights === null, cafe?.highlights);
  check("empty address is stored empty, never demo data", cafe?.address === null, cafe?.address);
  check("empty hours are stored empty, never demo data", cafe?.hours === null, cafe?.hours);

  section("Tenant isolation");
  const bBefore = await getCafe(b.cookie);
  await call("POST", "/api/cafe", { cookie: a.cookie, body: { ...base, name: tag("A again"), cafeId: b.cafeId, id: b.cafeId } });
  const bAfter = await getCafe(b.cookie);
  check("a forged cafeId/id in the body cannot touch café B", bAfter?.name === bBefore?.name && bAfter?.id === b.cafeId);
  check("café A's save applied to café A", (await getCafe(a.cookie))?.name === tag("A again"));
  check("each café reads only its own row", (await getCafe(a.cookie))?.id === a.cafeId && bAfter?.id === b.cafeId);

  section("Deleted gallery photos stay deleted");
  const oldPhoto = "https://images.unsplash.com/photo-old-private";
  await sql.query(`UPDATE cafes SET gallery_images = $2 WHERE id = $1`, [a.cafeId, JSON.stringify([oldPhoto])]);
  const added = await call("POST", "/api/gallery", { cookie: a.cookie, body: { url: oldPhoto, alt: "Old photo" } });
  const photoId = added.json?.data?.id;
  check("(setup) a photo copied from the older list is in the gallery", added.status === 201 || added.status === 200, `${added.status}`);
  expectStatus("café B cannot delete café A's photo → 404", await call("DELETE", `/api/gallery/${photoId}`, { cookie: b.cookie }), 404);
  expectStatus("café A deletes it → 200", await call("DELETE", `/api/gallery/${photoId}`, { cookie: a.cookie }), 200);
  const [{ gallery_images: legacy }] = await sql.query(`SELECT gallery_images FROM cafes WHERE id = $1`, [a.cafeId]);
  check("deleting it also clears the older list, so the photo cannot come back", legacy === null, String(legacy));
}

await finish(main);
