// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { documentDiscountWithoutTax as rule } from "../../src/rules/document-discount-without-tax.mjs";
import { DEFINITIONS, general, line, reverseCharge } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

const TAXED_LINES = [line("10000.00", general())];
const DISCOUNT_WITH_VAT = { taxes: [{ cat: "VAT", rate: "general" }] };
const DISCOUNT_WITH_IRPF = { taxes: [{ cat: "IRPF", percent: "1.0%" }] };

describe("document-discount-without-tax", () => {
  test("warns about invoice-level discounts that declare no VAT", () => {
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_VAT, {}] }), [
      {
        code: "SCI-DISCOUNT-01",
        rule: "document-discount-without-tax",
        severity: "warn",
        paths: ["$.discounts[1]"],
        message:
          "GOBL does not take an invoice-level discount off the VAT base unless the discount declares VAT, so VAT is charged on money the customer does not pay. The law leaves discounts granted at the time of the operation out of the base.",
        sources: [
          {
            title: "Ley 37/1992, art. 78.Tres.2º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a78",
          },
        ],
      },
    ]);
    // A discount that declares only IRPF lowers the IRPF base and leaves the VAT base as it was.
    assert.deepEqual(
      run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_IRPF] }).map((finding) => finding.paths),
      [["$.discounts[0]"]],
    );
  });

  test("says nothing when every discount declares its VAT, or there are no discounts", () => {
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_VAT] }), []);
    const withVatAndIrpf = { taxes: [...DISCOUNT_WITH_VAT.taxes, ...DISCOUNT_WITH_IRPF.taxes] };
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [withVatAndIrpf] }), []);
    assert.deepEqual(run({ lines: TAXED_LINES }), []);
  });

  test("says nothing when no line is taxed", () => {
    assert.deepEqual(run({ lines: [line("100.00", reverseCharge())], discounts: [{}] }), []);
  });

  test("runs on any invoice, with or without construction facts", () => {
    assert.equal(rule.needsFacts, false);
  });
});
