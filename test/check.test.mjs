// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { check, NO_FACTS_NOTICE } from "../src/check.mjs";
import { RULES } from "../src/rules/index.mjs";
import {
  DEFINITIONS,
  line,
  reduced,
  renovationInvoice,
  renovationWith,
} from "../test-helpers/invoice.mjs";

describe("RULES", () => {
  test("lists the eight rules of the spec, in code order", () => {
    assert.deepEqual(
      RULES.map((rule) => rule.code),
      [
        "SCI-REDUCED-RATE-01",
        "SCI-REDUCED-RATE-02",
        "SCI-REDUCED-RATE-03",
        "SCI-REDUCED-RATE-04",
        "SCI-REVERSE-CHARGE-01",
        "SCI-REVERSE-CHARGE-02",
        "SCI-MENTION-01",
        "SCI-DISCOUNT-01",
      ],
    );
  });
});

describe("check", () => {
  test("finds nothing on a qualifying renovation", () => {
    assert.deepEqual(check(renovationInvoice(), DEFINITIONS), { notice: null, findings: [] });
  });

  test("returns warnings before unknowns", () => {
    const invoice = renovationWith({ "customer-kind": "business" }, ["works-started"]);
    assert.deepEqual(
      check(invoice, DEFINITIONS).findings.map((finding) => `${finding.severity} ${finding.code}`),
      ["warn SCI-REDUCED-RATE-03", "unknown SCI-REDUCED-RATE-02"],
    );
  });

  test("without construction facts, runs only the rules that need none, and says so", () => {
    // At 10%, SCI-REDUCED-RATE-04 would ask for construction-work if it ran.
    const report = check({ lines: [line("10000.00", reduced())], discounts: [{}] }, DEFINITIONS);
    assert.equal(report.notice, NO_FACTS_NOTICE);
    assert.deepEqual(
      report.findings.map((finding) => finding.code),
      ["SCI-DISCOUNT-01"],
    );
  });

  test("does not throw on an invoice with nothing in it", () => {
    for (const invoice of [{}, { lines: [] }, { meta: {}, notes: [] }]) {
      assert.deepEqual(check(invoice, DEFINITIONS), { notice: NO_FACTS_NOTICE, findings: [] });
    }
  });
});
