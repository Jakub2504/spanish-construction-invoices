// @ts-check
import { hasReverseCharge, linesWhere } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REVERSE-CHARGE-02",
  id: "reverse-charge-facts-missing",
  sources: [SOURCES.reverseChargeConstruction],
};

/**
 * Reverse charge in construction depends on the kind of work, on the customer's role and on the
 * customer acting as a business. A main contractor or a subcontractor does so by definition, but
 * a developer can be an individual or a community of owners, so then `customer-kind` is needed.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (linesWhere(invoice, hasReverseCharge).length === 0) {
    return [];
  }
  const keys =
    facts.values.get("customer-role") === "developer"
      ? ["construction-work", "customer-kind", "customer-role"]
      : ["construction-work", "customer-role"];
  const needed = requireFacts(facts, keys);
  if (needed.ok) {
    return [];
  }
  const message = `Reverse charge is used, but it cannot be checked: ${needed.reasons.join("; ")}.`;
  return [makeFinding(INFO, "unknown", needed.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reverseChargeFactsMissing = { ...INFO, needsFacts: true, run };
