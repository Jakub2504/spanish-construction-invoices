// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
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
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const problems = [];
  if (kind === "business") {
    paths.push("$.meta.customer-kind");
    problems.push("the customer is declared as a business");
  }
  if (facts.values.get("dwelling-use") === "other") {
    paths.push("$.meta.dwelling-use");
    problems.push("the dwelling is not declared as in private use");
  }
  if (problems.length > 0) {
    const message = `The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: ${problems.join("; ")}.`;
    return [makeFinding(INFO, "warn", paths, message)];
  }
  const use = requireFacts(facts, ["dwelling-use"]);
  return use.ok ? [] : [cannotCheck(use)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateCustomer = { ...INFO, needsFacts: true, run };
