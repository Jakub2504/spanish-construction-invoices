// @ts-check
import { hasReverseCharge, linesWhere } from "../claims.mjs";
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

const WORK_OUT_OF_SCOPE = {
  renovation: "the work is declared as a renovation",
  other: "the work is declared as neither urbanisation, construction nor rehabilitation",
};

const CUSTOMER_NOT_A_BUSINESS = {
  "private-individual": "the customer is a private individual",
  "community-of-owners": "the customer is a community of owners",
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
  if (linesWhere(invoice, hasReverseCharge).length === 0) {
    return [];
  }
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const problems = [];
  const work = facts.values.get("construction-work");
  if (work === "renovation" || work === "other") {
    paths.push("$.meta.construction-work");
    problems.push(WORK_OUT_OF_SCOPE[work]);
  }
  const kind = facts.values.get("customer-kind");
  if (kind === "private-individual" || kind === "community-of-owners") {
    paths.push("$.meta.customer-kind");
    problems.push(CUSTOMER_NOT_A_BUSINESS[kind]);
  }
  if (facts.values.get("customer-role") === "other") {
    paths.push("$.meta.customer-role");
    problems.push("the customer is not the developer, the main contractor or a subcontractor");
  }
  if (problems.length === 0) {
    return [];
  }
  const message = `Reverse charge in construction covers urbanisation, construction and rehabilitation work invoiced to a business acting as the developer, the main contractor or a subcontractor. Here: ${problems.join("; ")}.`;
  return [makeFinding(INFO, "warn", paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reverseChargeScope = { ...INFO, needsFacts: true, run };
