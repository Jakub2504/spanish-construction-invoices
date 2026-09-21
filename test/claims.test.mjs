// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  anyLine,
  claimsRenovationReducedRate,
  hasReducedVat,
  hasReverseCharge,
  hasTaxedVat,
} from "../src/claims.mjs";
import { readFacts } from "../src/facts.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationInvoice,
  reverseCharge,
} from "../test-helpers/invoice.mjs";

describe("line claims", () => {
  test("tell reduced VAT, taxed VAT and reverse charge apart", () => {
    const lines = [
      line("1.00", reduced()),
      line("1.00", general()),
      line("1.00", reverseCharge()),
      line("1.00", []),
    ];
    assert.deepEqual(
      lines.map((l) => [hasReducedVat(l), hasTaxedVat(l), hasReverseCharge(l)]),
      [
        [true, true, false],
        [false, true, false],
        [false, false, true],
        [false, false, false],
      ],
    );
  });

  test("take VAT written only as a percent of exactly 10% as the reduced rate", () => {
    /** @param {string} percent */
    const vat = (percent) => [{ cat: "VAT", key: "standard", percent }];
    assert.deepEqual(
      ["10%", "10.0%", "21%", "4%"].map((percent) => hasReducedVat(line("1.00", vat(percent)))),
      [true, true, false, false],
    );
  });

  test("anyLine tells whether any line passes the test, which also gets the line's position", () => {
    const invoice = { lines: [line("1.00", general()), line("1.00", reverseCharge())] };
    assert.equal(anyLine(invoice, hasReverseCharge), true);
    assert.equal(anyLine(invoice, hasReducedVat), false);
    assert.equal(anyLine({}, hasReverseCharge), false);
    assert.equal(
      anyLine(invoice, (_line, index) => index === 1),
      true,
    );
  });
});

describe("claimsRenovationReducedRate", () => {
  test("is true for a renovation with reduced VAT on its lines", () => {
    const invoice = renovationInvoice();
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), true);
  });

  test("is false when the work is not declared as a renovation", () => {
    const invoice = renovationInvoice({ meta: { "construction-work": "construction" } });
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), false);
  });

  test("is false when only a line outside the operation has reduced VAT", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", general(), { "construction-cost": "labour" }),
        line("50.00", reduced(), { "construction-operation": "other-sale" }),
      ],
    });
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), false);
  });

  test("counts a reduced line whose operation is not valid, because it could be part of the work", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", general(), { "construction-cost": "labour" }),
        line("50.00", reduced(), { "construction-operation": "other_sale" }),
      ],
    });
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), true);
  });
});

/**
 * Compiles only if a full GOBL invoice fits the view the checker reads.
 * @param {import("@invopop/gobl").bill.Invoice} invoice
 * @returns {import("../src/facts.mjs").InvoiceView}
 */
function asView(invoice) {
  return invoice;
}

describe("InvoiceView", () => {
  test("a full GOBL invoice fits it (checked by npm run typecheck)", () => {
    assert.equal(typeof asView, "function");
  });
});
