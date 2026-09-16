// @ts-check

/**
 * @typedef {import("./sources.mjs").Source} Source
 * @typedef {"warn" | "unknown"} Severity
 */

/**
 * What the checker reports. `code`, `paths` and `message` match GOBL's own validation faults.
 * @typedef {object} Finding
 * @property {string} code stable code, for example "SCI-REDUCED-RATE-01"
 * @property {string} rule the rule's id, for example "reduced-rate-material-share"
 * @property {Severity} severity
 * @property {string[]} paths JSON paths inside the invoice
 * @property {string} message one or two plain sentences
 * @property {readonly Source[]} sources
 */

/**
 * @typedef {object} RuleInfo
 * @property {string} code
 * @property {string} id
 * @property {readonly Source[]} sources
 */

/**
 * A check over one built invoice.
 * @typedef {object} Rule
 * @property {string} code
 * @property {string} id
 * @property {readonly Source[]} sources
 * @property {boolean} needsFacts true when the rule only runs on invoices that declare construction facts
 * @property {(invoice: import("./facts.mjs").InvoiceView, facts: import("./facts.mjs").Facts) => Finding[]} run
 */

/**
 * @param {RuleInfo} rule
 * @param {Severity} severity
 * @param {string[]} paths
 * @param {string} message
 * @returns {Finding}
 */
export function makeFinding(rule, severity, paths, message) {
  return { code: rule.code, rule: rule.id, severity, paths, message, sources: rule.sources };
}

/** @type {Record<Severity, number>} */
const SEVERITY_ORDER = { warn: 0, unknown: 1 };

/**
 * Warnings first, then unknowns, each group ordered by code. Returns a new array.
 * @param {Finding[]} findings
 * @returns {Finding[]}
 */
export function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const bySeverity = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (bySeverity !== 0) {
      return bySeverity;
    }
    if (a.code === b.code) {
      return 0;
    }
    return a.code < b.code ? -1 : 1;
  });
}
