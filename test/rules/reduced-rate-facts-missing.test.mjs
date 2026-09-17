// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateFactsMissing as rule } from "../../src/rules/reduced-rate-facts-missing.mjs";
import {
  atGeneralRate,
  DEFINITIONS,
  renovationInvoice,
  renovationWith,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-facts-missing", () => {
  test("says nothing when the kind of work is declared, or when no line has reduced VAT", () => {
    assert.deepEqual(run(renovationInvoice()), []);
    assert.deepEqual(run(atGeneralRate(renovationWith({}, ["construction-work"]))), []);
  });

  test("cannot tell whether the renovation conditions apply without the kind of work", () => {
    assert.deepEqual(run(renovationWith({}, ["construction-work"])), [
      {
        code: "SCI-REDUCED-RATE-04",
        rule: "reduced-rate-facts-missing",
        severity: "unknown",
        paths: ["$.meta.construction-work"],
        message:
          "Some lines have reduced VAT, but construction-work is not declared, so it is not possible to tell whether the conditions for a renovation apply.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
  });

  test("names a value that is not valid", () => {
    assert.deepEqual(
      run(renovationWith({ "construction-work": "reforma" })).map((finding) => finding.message),
      [
        'Some lines have reduced VAT, but construction-work is "reforma", which is not renovation, rehabilitation, construction, urbanization or other, so it is not possible to tell whether the conditions for a renovation apply.',
      ],
    );
  });
});
