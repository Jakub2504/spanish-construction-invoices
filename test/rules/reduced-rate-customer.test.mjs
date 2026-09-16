// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateCustomer as rule } from "../../src/rules/reduced-rate-customer.mjs";
import { DEFINITIONS, general, line, renovationWith } from "../../test-helpers/invoice.mjs";

/**
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 */
function run(changes, leaveOut = []) {
  const invoice = renovationWith(changes, leaveOut);
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-customer", () => {
  test("says nothing for a customer who qualifies, or when no renovation is claimed at the reduced rate", () => {
    assert.deepEqual(run({}), []);
    assert.deepEqual(run({ "customer-kind": "community-of-owners" }, ["dwelling-use"]), []);
    assert.deepEqual(run({ "customer-kind": "community-of-owners", "dwelling-use": "other" }), []);
    assert.deepEqual(run({ "construction-work": "construction", "customer-kind": "business" }), []);
    const generalRate = {
      ...renovationWith({ "customer-kind": "business" }),
      lines: [line("10000.00", general(), { "construction-cost": "labour" })],
    };
    assert.deepEqual(rule.run(generalRate, readFacts(generalRate, DEFINITIONS)), []);
  });

  test("warns when the customer is declared as a business", () => {
    assert.deepEqual(run({ "customer-kind": "business" }), [
      {
        code: "SCI-REDUCED-RATE-03",
        rule: "reduced-rate-customer",
        severity: "warn",
        paths: ["$.meta.customer-kind"],
        message:
          "The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: the customer is declared as a business.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
    assert.deepEqual(
      run({ "customer-kind": "business" }, ["dwelling-use"]).map(({ severity, paths }) => ({
        severity,
        paths,
      })),
      [{ severity: "warn", paths: ["$.meta.customer-kind"] }],
    );
  });

  test("names every problem at once", () => {
    const [finding] = run({ "customer-kind": "business", "dwelling-use": "other" });
    assert.deepEqual(finding?.paths, ["$.meta.customer-kind", "$.meta.dwelling-use"]);
    assert.equal(
      finding?.message,
      "The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: the customer is declared as a business; the dwelling is not declared as in private use.",
    );
  });

  test("cannot judge when a fact is missing", () => {
    assert.deepEqual(
      run({}, ["dwelling-use"]).map(({ severity, paths, message }) => ({
        severity,
        paths,
        message,
      })),
      [
        {
          severity: "unknown",
          paths: ["$.meta.dwelling-use"],
          message: "The condition on the customer cannot be checked: dwelling-use is not declared.",
        },
      ],
    );
    assert.deepEqual(
      run({ "dwelling-use": "other" }, ["customer-kind"]).map((finding) => finding.message),
      ["The condition on the customer cannot be checked: customer-kind is not declared."],
    );
  });
});
