import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";

// .env.local is the Neon "dev" branch. `npm run db:push:live` preloads
// .env.live (the live database); dotenv never overrides a value already set.
dotenv.config({ path: ".env.local", quiet: true });

export default defineConfig({
  schema: "./src/app/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
