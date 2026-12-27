import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

// Behind the game, the rules' own source: 20 lines of 60 characters.
const listing = readFileSync(new URL("./src/rules.ts", import.meta.url), "utf8")
  .split("// A course is endless")[1]!
  .replace(/\s+/g, " ")
  .slice(0, 1200);

export default defineConfig({
  base: "./", // works at the root of a domain as in a folder
  define: { __LISTING__: JSON.stringify(listing) },
});
