// @ts-check
import { readFacts } from "./facts.mjs";
import { sortFindings } from "./findings.mjs";
import { RULES } from "./rules/index.mjs";

/**
 * @typedef {import("./definitions.mjs").Definition} Definition
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./findings.mjs").Finding} Finding
 * @typedef {{ notice: string | null, findings: Finding[] }} Report
 */

export const NO_FACTS_NOTICE =
  "No construction facts declared, so only the checks that need no facts were run.";

/**
 * Runs the rules over one built GOBL invoice. It reads the document and never changes it.
 * @param {InvoiceView} invoice
 * @param {Definition[]} definitions
 * @returns {Report}
 */
export function check(invoice, definitions) {
  const facts = readFacts(invoice, definitions);
  const findings = RULES.filter((rule) => facts.declared || !rule.needsFacts).flatMap((rule) =>
    rule.run(invoice, facts),
  );
  return { notice: facts.declared ? null : NO_FACTS_NOTICE, findings: sortFindings(findings) };
}
