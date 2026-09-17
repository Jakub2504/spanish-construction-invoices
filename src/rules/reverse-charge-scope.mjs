// @ts-check
import { anyLine, hasReverseCharge } from "../claims.mjs";
import { flagFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REVERSE-CHARGE-01",
  id: "reverse-charge-scope",
  sources: [SOURCES.reverseChargeConstruction],
};

/** The declared values that leave an invoice outside reverse charge in construction, and why. */
const OUT_OF_SCOPE = {
  "construction-work": {
    renovation: "the work is declared as a renovation",
    other: "the work is declared as neither urbanisation, construction nor rehabilitation",
  },
  "customer-kind": {
    "private-individual": "the customer is a private individual",
    "community-of-owners": "the customer is a community of owners",
  },
  "customer-role": {
    other: "the customer is not the developer, the main contractor or a subcontractor",
  },
};

/**
 * Art. 84.Uno.2º.f: reverse charge in construction covers the urbanisation of land and the
 * construction or rehabilitation of buildings, for a business acting as the developer, the main
 * contractor or a subcontractor. A community of owners that has its building worked on does not
 * act as a business, as a rule (DGT ruling V1576-25, 5 Sep 2025:
 * https://petete.tributos.hacienda.gob.es/consultas/?num_consulta=V1576-25). Missing facts are
 * reported by `reverse-charge-facts-missing`.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (!anyLine(invoice, hasReverseCharge)) {
    return [];
  }
  const flagged = flagFacts(facts, OUT_OF_SCOPE);
  if (flagged.paths.length === 0) {
    return [];
  }
  const message = `Reverse charge in construction covers urbanisation, construction and rehabilitation work invoiced to a business acting as the developer, the main contractor or a subcontractor. Here: ${flagged.reasons.join("; ")}.`;
  return [makeFinding(INFO, "warn", flagged.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reverseChargeScope = { ...INFO, needsFacts: true, run };
