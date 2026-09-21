// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { shapeProblem } from "../src/invoice-shape.mjs";
import { general, line, renovationInvoice, subcontractInvoice } from "../test-helpers/invoice.mjs";

/**
 * @param {object} invoice
 * @returns {object} the invoice with the totals GOBL adds when it builds one
 */
function built(invoice) {
  return { ...invoice, totals: {} };
}

describe("shapeProblem", () => {
  test("finds nothing wrong in an invoice with the parts the checker reads", () => {
    const invoices = [
      {},
      renovationInvoice(),
      subcontractInvoice({
        notes: [{ text: "Inversión del sujeto pasivo." }],
        discounts: [{}, { taxes: [{ cat: "VAT" }] }],
        charges: [{}],
      }),
      { type: 5, meta: { "construction-work": 5 }, lines: [{ item: {}, total: 5 }] },
    ].map(built);
    for (const invoice of invoices) {
      assert.equal(shapeProblem(invoice), null, JSON.stringify(invoice));
    }
  });

  test("turns away an invoice that GOBL has not built, which has no totals", () => {
    assert.equal(
      shapeProblem(renovationInvoice()),
      "$.totals is missing (build the invoice with GOBL first)",
    );
    assert.equal(shapeProblem({ totals: [] }), "$.totals should be an object");
  });

  test("names the first part that does not have the shape of a built GOBL invoice", () => {
    /** @type {[object, string][]} */
    const cases = [
      [{ meta: null }, "$.meta should be an object"],
      [{ meta: ["renovation"] }, "$.meta should be an object"],
      [{ lines: {} }, "$.lines should be a list"],
      [{ lines: [null] }, "$.lines[0] should be an object"],
      [{ lines: [line("1.00", general()), { taxes: [] }] }, "$.lines[1].item should be an object"],
      [{ lines: [{ item: { meta: "renovation" } }] }, "$.lines[0].item.meta should be an object"],
      [{ lines: [{ item: {}, taxes: {} }] }, "$.lines[0].taxes should be a list"],
      [{ lines: [{ item: {}, taxes: [null] }] }, "$.lines[0].taxes[0] should be an object"],
      [{ discounts: [null] }, "$.discounts[0] should be an object"],
      [{ discounts: [{ taxes: "VAT" }] }, "$.discounts[0].taxes should be a list"],
      [{ charges: 5 }, "$.charges should be a list"],
      [{ notes: {} }, "$.notes should be a list"],
      [{ notes: [{}] }, "$.notes[0].text should be text"],
    ];
    assert.equal(shapeProblem([]), "$ should be an object");
    for (const [invoice, problem] of cases) {
      assert.equal(shapeProblem(built(invoice)), problem, JSON.stringify(invoice));
    }
  });
});
