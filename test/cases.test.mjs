// @ts-check
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { listCases } from "../src/cases.mjs";
import { check } from "../src/check.mjs";
import { loadDefinitions } from "../src/definitions.mjs";

const casesDir = fileURLToPath(new URL("../cases/", import.meta.url));
const definitions = loadDefinitions();

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("the case pack", () => {
  test("has the seven cases of the spec", () => {
    assert.deepEqual(
      listCases(casesDir).map((folder) => basename(folder)),
      [
        "corrective-rate-fix",
        "credit-note",
        "general-discount",
        "materials-over-40",
        "renovation-10",
        "subcontract-reverse-charge",
        "two-rates",
      ],
    );
  });

  for (const folder of listCases(casesDir)) {
    test(`${basename(folder)}: its files are there and the checker finds what is expected`, () => {
      for (const file of ["invoice.json", "built.json", "findings.json", "notes.md"]) {
        assert.ok(existsSync(join(folder, file)), `${basename(folder)} has no ${file}`);
      }
      const report = check(readJson(join(folder, "built.json")), definitions);
      assert.deepEqual(
        {
          notice: report.notice !== null,
          findings: report.findings.map(({ code, severity, paths }) => ({ code, severity, paths })),
        },
        readJson(join(folder, "findings.json")),
      );
    });
  }

  test("records the GOBL engine and core the cases were built with", () => {
    const manifest = readJson(join(casesDir, "manifest.json"));
    assert.match(manifest.engine, /^(cli|api)$/);
    assert.match(manifest.gobl, /^v\d+\.\d+\.\d+$/);
  });
});
