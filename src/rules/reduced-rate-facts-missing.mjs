// @ts-check
import { hasReducedVat, linesWhere } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-04",
  id: "reduced-rate-facts-missing",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * Without a valid `construction-work`, the other reduced-rate rules cannot know whether they
 * apply. This rule says so instead of letting them stay silent.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (linesWhere(invoice, hasReducedVat).length === 0) {
    return [];
  }
  const work = requireFacts(facts, ["construction-work"]);
  if (work.ok) {
    return [];
  }
  const message = `Some lines have reduced VAT, but ${work.reasons.join("; ")}, so it is not possible to tell whether the conditions for a renovation apply.`;
  return [makeFinding(INFO, "unknown", work.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateFactsMissing = { ...INFO, needsFacts: true, run };
