// @ts-check
import { hasTaxedVat, linesWhere } from "../claims.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-DISCOUNT-01",
  id: "document-discount-without-tax",
  sources: [SOURCES.discountsExcludedFromBase],
};

/**
 * GOBL takes an invoice-level discount off the base of each tax the discount declares, and only
 * those. Checked with `gobl build` on core v0.505.0: 10000.00 at 21% with a 5% discount gives
 * 2100.00 of VAT with no `taxes` (16 Sep 2026), 1995.00 with VAT, and 2100.00 again with IRPF
 * only (17 Sep 2026). Art. 78.Tres.2º leaves discounts granted at the time of the operation out
 * of the base.
 * @param {InvoiceView} invoice
 * @returns {Finding[]}
 */
function run(invoice) {
  if (linesWhere(invoice, hasTaxedVat).length === 0) {
    return [];
  }
  /** @type {string[]} */
  const paths = [];
  for (const [index, discount] of (invoice.discounts ?? []).entries()) {
    if (!(discount.taxes ?? []).some((tax) => tax.cat === "VAT")) {
      paths.push(`$.discounts[${index}]`);
    }
  }
  if (paths.length === 0) {
    return [];
  }
  const message =
    "GOBL does not take an invoice-level discount off the VAT base unless the discount declares VAT, so VAT is charged on money the customer does not pay. The law leaves discounts granted at the time of the operation out of the base.";
  return [makeFinding(INFO, "warn", paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const documentDiscountWithoutTax = { ...INFO, needsFacts: false, run };
