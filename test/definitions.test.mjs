// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeAllowed, isAllowed, loadDefinitions } from "../src/definitions.mjs";
import { SOURCES } from "../src/sources.mjs";

const definitions = loadDefinitions();

/**
 * @param {string} key
 * @returns {import("../src/definitions.mjs").Definition}
 */
function definition(key) {
  const found = definitions.find((candidate) => candidate.key === key);
  assert.ok(found, `no definition for ${key}`);
  return found;
}

describe("loadDefinitions", () => {
  test("declares the nine facts of the spec, each at its level", () => {
    assert.deepEqual(
      definitions.map((d) => `${d.level}:${d.key}`),
      [
        "invoice:construction-work",
        "invoice:customer-kind",
        "invoice:customer-role",
        "invoice:dwelling-use",
        "invoice:dwelling-finished",
        "invoice:works-started",
        "item:construction-cost",
        "item:materials-cost",
        "item:construction-operation",
      ],
    );
  });

  test("names and describes every fact in English and Spanish", () => {
    for (const d of definitions) {
      for (const text of [d.name.en, d.name.es, d.desc.en, d.desc.es]) {
        assert.ok(text.length > 0, d.key);
      }
    }
  });

  test("cites only the sources findings cite, with the same link, in both languages", () => {
    const cited = Object.values(SOURCES).map((source) => `${source.title} ${source.url}`);
    for (const d of definitions) {
      for (const source of d.sources) {
        for (const title of [source.title.en, source.title.es]) {
          assert.ok(cited.includes(`${title} ${source.url}`), `${d.key}: ${title} ${source.url}`);
        }
      }
    }
  });
});

describe("isAllowed", () => {
  test("a code must be one of the listed values", () => {
    assert.equal(isAllowed(definition("construction-work"), "renovation"), true);
    assert.equal(isAllowed(definition("construction-work"), "reforma"), false);
  });

  test("a date must be a real calendar date written as YYYY-MM-DD", () => {
    assert.equal(isAllowed(definition("works-started"), "2026-06-01"), true);
    assert.equal(isAllowed(definition("works-started"), "2024-02-29"), true);
    assert.equal(isAllowed(definition("works-started"), "2026-02-29"), false);
    assert.equal(isAllowed(definition("works-started"), "01/06/2026"), false);
  });

  test("an amount must be zero or more, with two decimals at most", () => {
    assert.equal(isAllowed(definition("materials-cost"), "3200.00"), true);
    assert.equal(isAllowed(definition("materials-cost"), "3200"), true);
    assert.equal(isAllowed(definition("materials-cost"), "3200.001"), false);
    assert.equal(isAllowed(definition("materials-cost"), "-5.00"), false);
  });

  test("an operation id follows GOBL's key pattern", () => {
    assert.equal(isAllowed(definition("construction-operation"), "appliance-sale"), true);
    assert.equal(isAllowed(definition("construction-operation"), "Appliance sale"), false);
  });

  test("a value that is not text is never allowed", () => {
    assert.equal(isAllowed(definition("materials-cost"), 3200), false);
    assert.equal(isAllowed(definition("construction-work"), undefined), false);
  });
});

describe("describeAllowed", () => {
  test("lists codes in plain English", () => {
    assert.equal(describeAllowed(definition("customer-kind")), "private-individual or business");
    assert.equal(
      describeAllowed(definition("construction-work")),
      "renovation, rehabilitation, construction, urbanization or other",
    );
  });

  test("describes dates, amounts and keys", () => {
    assert.equal(describeAllowed(definition("works-started")), "a date written as YYYY-MM-DD");
    assert.equal(describeAllowed(definition("materials-cost")), "an amount such as 3200.00");
    assert.equal(
      describeAllowed(definition("construction-operation")),
      "a lowercase key such as main",
    );
  });
});
