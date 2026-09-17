// @ts-check
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** @typedef {import("./engine.mjs").Engine} Engine */

/**
 * @param {unknown} value
 * @returns {string} JSON with two-space indentation and a final newline
 */
export function toJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * The case folders inside `casesDir`, sorted by name.
 * @param {string} casesDir
 * @returns {string[]}
 */
export function listCases(casesDir) {
  return readdirSync(casesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(casesDir, entry.name))
    .sort();
}

/**
 * Builds one case folder with `engine` and writes `built.json`.
 *
 * A correction case also has `correction.json` with `options` and `document`. The built invoice
 * goes through `correct` with `options`, the fields in `document` replace what `correct`
 * produced, and the result is built again. `correct` gives the new document today's date and no
 * uuid or code (checked on 17 Sep 2026 with the CLI and the API), so `document` fixes them to
 * keep `built.json` the same from one build to the next. It restores `meta` too: both engines
 * kept it that day, but a note of 16 Sep 2026 says it was dropped.
 * @param {string} folder
 * @param {Engine} engine
 * @returns {Promise<object>} the built document
 */
export async function buildCase(folder, engine) {
  let built = await engine.build(readJson(join(folder, "invoice.json")));
  const correctionPath = join(folder, "correction.json");
  if (existsSync(correctionPath)) {
    const { options, document = {} } = readJson(correctionPath);
    const corrected = await engine.correct(built, options);
    built = await engine.build({ ...corrected, ...document });
  }
  writeFileSync(join(folder, "built.json"), toJson(built));
  return built;
}
