// @ts-check
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { buildCase, listCases, toJson } from "../src/cases.mjs";

const root = mkdtempSync(join(tmpdir(), "sci-cases-"));
after(() => rmSync(root, { recursive: true, force: true }));

/**
 * @param {string} name
 * @param {Record<string, unknown>} files file name to JSON content
 * @returns {string} the folder
 */
function caseFolder(name, files) {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  for (const [file, value] of Object.entries(files)) {
    writeFileSync(join(folder, file), toJson(value));
  }
  return folder;
}

/**
 * An engine that records what it is asked to do.
 * @param {string[]} calls
 * @returns {import("../src/engine.mjs").Engine}
 */
function recordingEngine(calls) {
  return {
    name: "cli",
    version: "v0.505.0",
    build: async (doc) => {
      calls.push(`build ${JSON.stringify(doc)}`);
      return { ...doc, built: true };
    },
    correct: async (doc, options) => {
      calls.push(`correct ${JSON.stringify(options)}`);
      return { type: "corrective", preceding: [{ from: doc }] };
    },
  };
}

describe("buildCase", () => {
  test("builds a plain case and writes built.json as two-space JSON with a final newline", async () => {
    const folder = caseFolder("plain", { "invoice.json": { code: "1" } });
    /** @type {string[]} */
    const calls = [];
    assert.deepEqual(await buildCase(folder, recordingEngine(calls)), { code: "1", built: true });
    assert.deepEqual(calls, ['build {"code":"1"}']);
    assert.equal(
      readFileSync(join(folder, "built.json"), "utf8"),
      '{\n  "code": "1",\n  "built": true\n}\n',
    );
  });

  test("a correction case builds, corrects, restores the given fields and builds again", async () => {
    const folder = caseFolder("correction", {
      "invoice.json": { code: "1" },
      "correction.json": {
        options: { type: "corrective" },
        document: { code: "R1", meta: { a: "b" } },
      },
    });
    /** @type {string[]} */
    const calls = [];
    const built = await buildCase(folder, recordingEngine(calls));
    assert.deepEqual(calls, [
      'build {"code":"1"}',
      'correct {"type":"corrective"}',
      'build {"type":"corrective","preceding":[{"from":{"code":"1","built":true}}],"code":"R1","meta":{"a":"b"}}',
    ]);
    assert.deepEqual(built, {
      type: "corrective",
      preceding: [{ from: { code: "1", built: true } }],
      code: "R1",
      meta: { a: "b" },
      built: true,
    });
  });
});

describe("listCases", () => {
  test("lists only the case folders, sorted", () => {
    const casesDir = mkdtempSync(join(root, "listing-"));
    mkdirSync(join(casesDir, "b-case"));
    mkdirSync(join(casesDir, "a-case"));
    writeFileSync(join(casesDir, "manifest.json"), "{}\n");
    assert.deepEqual(listCases(casesDir), [join(casesDir, "a-case"), join(casesDir, "b-case")]);
  });
});
