// @ts-check
import { parseDecimal } from "./money.mjs";

/**
 * @typedef {import("./facts.mjs").Facts} Facts
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./facts.mjs").LineView} LineView
 * @typedef {import("@invopop/gobl").tax.Combo} Combo
 */

/**
 * @param {LineView} line
 * @param {(tax: Combo) => boolean} test
 * @returns {boolean}
 */
function hasVat(line, test) {
  return (line.taxes ?? []).some((tax) => tax.cat === "VAT" && test(tax));
}

/**
 * @param {string | undefined} percent such as "10%" or "10.0%"
 * @returns {boolean} whether it is exactly 10%
 */
function isTenPercent(percent) {
  const value = parseDecimal(percent?.replace(/%$/, ""));
  return value !== null && value.units === 10n * 10n ** BigInt(value.scale);
}

/**
 * Whether the line carries VAT at the reduced rate: the `reduced` rate, or exactly 10% written
 * without a rate, which GOBL builds as it is (checked with core v0.505.0 on 21 Sep 2026).
 * @param {LineView} line
 * @returns {boolean}
 */
export function hasReducedVat(line) {
  return hasVat(
    line,
    (tax) => tax.rate === "reduced" || (tax.rate === undefined && isTenPercent(tax.percent)),
  );
}

/**
 * @param {LineView} line
 * @returns {boolean} whether the line carries VAT that is charged, at any rate
 */
export function hasTaxedVat(line) {
  return hasVat(line, (tax) => (tax.key ?? "standard") === "standard");
}

/**
 * @param {LineView} line
 * @returns {boolean} whether the line is under reverse charge
 */
export function hasReverseCharge(line) {
  return hasVat(line, (tax) => tax.key === "reverse-charge");
}

/**
 * Whether any line of the invoice passes `test`.
 * @param {InvoiceView} invoice
 * @param {(line: LineView, index: number) => boolean} test
 * @returns {boolean}
 */
export function anyLine(invoice, test) {
  return (invoice.lines ?? []).some(test);
}

/**
 * Whether the invoice claims the reduced rate for a renovation: the work is declared as a
 * renovation and a line of the construction operation carries reduced VAT. A line whose operation
 * is not valid counts, since it could be part of the work.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {boolean}
 */
export function claimsRenovationReducedRate(invoice, facts) {
  if (facts.values.get("construction-work") !== "renovation") {
    return false;
  }
  return anyLine(
    invoice,
    (line, index) => hasReducedVat(line) && ["main", null].includes(facts.lines[index]?.operation),
  );
}
