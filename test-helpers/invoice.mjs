// @ts-check
import { loadDefinitions } from "../src/definitions.mjs";

/**
 * @typedef {import("../src/facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../src/facts.mjs").LineView} LineView
 * @typedef {import("@invopop/gobl").tax.Combo} Combo
 */

export const DEFINITIONS = loadDefinitions();

/** @returns {Combo[]} VAT at 10%, as GOBL returns it after a build */
export function reduced() {
  return [{ cat: "VAT", key: "standard", rate: "reduced", percent: "10.0%" }];
}

/** @returns {Combo[]} VAT at 21%, as GOBL returns it after a build */
export function general() {
  return [{ cat: "VAT", key: "standard", rate: "general", percent: "21.0%" }];
}

/** @returns {Combo[]} reverse charge, as GOBL returns it after a build */
export function reverseCharge() {
  return [{ cat: "VAT", key: "reverse-charge" }];
}

/**
 * A built line with only the fields the checker reads.
 * @param {string} total
 * @param {Combo[]} taxes
 * @param {Record<string, string>} [meta] the item's meta
 * @returns {LineView}
 */
export function line(total, taxes, meta) {
  return { item: meta === undefined ? {} : { meta }, taxes, total };
}

/** @returns {Record<string, string>} the facts of a renovation that qualifies for the reduced rate */
export function renovationFacts() {
  return {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01",
  };
}

/**
 * A qualifying renovation: 6000.00 of labour and 4000.00 of materials that cost 3200.00, both at 10%.
 * @param {Partial<InvoiceView>} [overrides] top-level fields to replace
 * @returns {InvoiceView}
 */
export function renovationInvoice(overrides = {}) {
  return {
    meta: renovationFacts(),
    lines: [
      line("6000.00", reduced(), { "construction-cost": "labour" }),
      line("4000.00", reduced(), { "construction-cost": "materials", "materials-cost": "3200.00" }),
    ],
    ...overrides,
  };
}

/**
 * A qualifying renovation with some invoice facts changed or left out.
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 * @returns {InvoiceView}
 */
export function renovationWith(changes, leaveOut = []) {
  const meta = Object.fromEntries(
    Object.entries({ ...renovationFacts(), ...changes }).filter(([key]) => !leaveOut.includes(key)),
  );
  return renovationInvoice({ meta });
}

/**
 * The same invoice with every line at 21%, to show that a reduced-rate rule stays silent on an
 * invoice it would otherwise report.
 * @param {InvoiceView} invoice
 * @returns {InvoiceView}
 */
export function atGeneralRate(invoice) {
  return {
    ...invoice,
    lines: (invoice.lines ?? []).map((each) => ({ ...each, taxes: general() })),
  };
}

/** @returns {Record<string, string>} the facts of a subcontractor working for the main contractor of a new building */
export function subcontractFacts() {
  return {
    "construction-work": "construction",
    "customer-kind": "business",
    "customer-role": "main-contractor",
  };
}

/**
 * A subcontractor's invoice under reverse charge: 18000.00 of work on a new building.
 * @param {Partial<InvoiceView>} [overrides] top-level fields to replace
 * @returns {InvoiceView}
 */
export function subcontractInvoice(overrides = {}) {
  return {
    meta: subcontractFacts(),
    lines: [line("18000.00", reverseCharge(), { "construction-cost": "labour" })],
    ...overrides,
  };
}
