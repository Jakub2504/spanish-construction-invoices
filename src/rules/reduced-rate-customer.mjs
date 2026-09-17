// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { flagFacts, requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-03",
  id: "reduced-rate-customer",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * The declared values that rule out the reduced rate for a customer who is not a community of
 * owners, and why.
 */
const NOT_ELIGIBLE = {
  "customer-kind": { business: "the customer is declared as a business" },
  "dwelling-use": { other: "the dwelling is not declared as in private use" },
};

/**
 * @param {{ paths: string[], reasons: string[] }} missing
 * @returns {Finding}
 */
function cannotCheck(missing) {
  const message = `The condition on the customer cannot be checked: ${missing.reasons.join("; ")}.`;
  return makeFinding(INFO, "unknown", missing.paths, message);
}

/**
 * Condition a) of art. 91.Uno.2.10º: the recipient must be an individual, not acting as a
 * business, who uses the dwelling privately. Its second paragraph also admits a community of
 * owners, with no condition on the use of the dwelling.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (!claimsRenovationReducedRate(invoice, facts)) {
    return [];
  }
  const customer = requireFacts(facts, ["customer-kind"]);
  if (!customer.ok) {
    return [cannotCheck(customer)];
  }
  const [kind] = customer.values;
  if (kind === "community-of-owners") {
    return [];
  }
  const flagged = flagFacts(facts, NOT_ELIGIBLE);
  if (flagged.paths.length > 0) {
    const message = `The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: ${flagged.reasons.join("; ")}.`;
    return [makeFinding(INFO, "warn", flagged.paths, message)];
  }
  const use = requireFacts(facts, ["dwelling-use"]);
  return use.ok ? [] : [cannotCheck(use)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateCustomer = { ...INFO, needsFacts: true, run };
