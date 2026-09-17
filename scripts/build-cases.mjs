#!/usr/bin/env node
// @ts-check
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCase, listCases, toJson } from "../src/cases.mjs";
import { createEngine } from "../src/engine.mjs";

const casesDir = fileURLToPath(new URL("../cases/", import.meta.url));
const engine = await createEngine();
console.log(`Building the cases with the GOBL ${engine.name} (core ${engine.version}).`);
for (const folder of listCases(casesDir)) {
  await buildCase(folder, engine);
  console.log(`  ${basename(folder)}`);
}
const manifest = { engine: engine.name, gobl: engine.version };
writeFileSync(new URL("../cases/manifest.json", import.meta.url), toJson(manifest));
