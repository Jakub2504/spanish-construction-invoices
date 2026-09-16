// @ts-check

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
 * @param {LineView} line
 * @returns {boolean} whether the line carries VAT at the reduced rate
 */
export function hasReducedVat(line) {
  return hasVat(line, (tax) => tax.rate === "reduced");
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
 * The positions of the lines that pass `test`.
 * @param {InvoiceView} invoice
 * @param {(line: LineView) => boolean} test
 * @returns {number[]}
 */
export function linesWhere(invoice, test) {
  /** @type {number[]} */
  const indexes = [];
  for (const [index, line] of (invoice.lines ?? []).entries()) {
    if (test(line)) {
      indexes.push(index);
    }
  }
  return indexes;
}

/**
 * Whether the invoice claims the reduced rate for a renovation: the work is declared as a
 * renovation and a line of the construction operation carries reduced VAT.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {boolean}
 */
export function claimsRenovationReducedRate(invoice, facts) {
  if (facts.values.get("construction-work") !== "renovation") {
    return false;
  }
  return facts.lines.some((line) => {
    const gobl = invoice.lines?.[line.index];
    return line.operation === "main" && gobl !== undefined && hasReducedVat(gobl);
  });
}
