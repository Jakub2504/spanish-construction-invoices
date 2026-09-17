// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reverseChargeFactsMissing as rule } from "../../src/rules/reverse-charge-facts-missing.mjs";
import { DEFINITIONS, general, line, subcontractInvoice } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reverse-charge-facts-missing", () => {
  test("says nothing when the facts reverse charge depends on are declared", () => {
    assert.deepEqual(run(subcontractInvoice()), []);
    // A main contractor or a subcontractor acts as a business, so customer-kind is not needed.
    const subcontractor = subcontractInvoice({
      meta: { "construction-work": "construction", "customer-role": "subcontractor" },
    });
    assert.deepEqual(run(subcontractor), []);
  });

  test("cannot check reverse charge without those facts", () => {
    const invoice = subcontractInvoice({
      meta: { "construction-work": "edificio", "customer-kind": "business" },
    });
    assert.deepEqual(run(invoice), [
      {
        code: "SCI-REVERSE-CHARGE-02",
        rule: "reverse-charge-facts-missing",
        severity: "unknown",
        paths: ["$.meta.construction-work", "$.meta.customer-role"],
        message:
          'Reverse charge is used, but it cannot be checked: construction-work is "edificio", which is not renovation, rehabilitation, construction, urbanization or other; customer-role is not declared.',
        sources: [
          {
            title: "Ley 37/1992, art. 84.Uno.2º.f",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a84",
          },
        ],
      },
    ]);
    // A developer can be an individual or a community of owners, so customer-kind is needed.
    const developer = subcontractInvoice({
      meta: { "construction-work": "construction", "customer-role": "developer" },
    });
    assert.deepEqual(
      run(developer).map(({ paths, message }) => ({ paths, message })),
      [
        {
          paths: ["$.meta.customer-kind"],
          message:
            "Reverse charge is used, but it cannot be checked: customer-kind is not declared.",
        },
      ],
    );
  });

  test("does not run without reverse charge", () => {
    assert.deepEqual(run(subcontractInvoice({ meta: {}, lines: [line("100.00", general())] })), []);
  });
});
