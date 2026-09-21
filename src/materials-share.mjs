// @ts-check
import { parseDecimal, sumDecimals } from "./money.mjs";

/**
 * @typedef {import("./facts.mjs").Facts} Facts
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./facts.mjs").LineFacts} LineFacts
 * @typedef {import("./money.mjs").Decimal} Decimal
 */

/**
 * @typedef {{ status: "known", base: Decimal, materialsCost: Decimal, paths: string[] }} ShareKnown
 * @typedef {{ status: "unknown", why: "missing-cost", paths: string[], base: Decimal, invoicedMaterials: Decimal }} ShareWithoutCost
 * @typedef {{ status: "unknown", why: "prices-include-tax" | "adjustments" | "unknown-operation" | "unlabelled" | "unreadable-total" | "no-base", paths: string[] }} ShareUnreadable
 * @typedef {ShareKnown | ShareWithoutCost | ShareUnreadable} Share
 */

/**
 * @param {{ line: LineFacts }[]} entries
 * @returns {string[]} where each line declares its materials-cost
 */
function costPaths(entries) {
  return entries.map((entry) => `$.lines[${entry.line.index}].item.meta.materials-cost`);
}

/**
 * The base and the materials cost of the construction operation (`main`), or why they cannot be known.
 * `paths` points at the facts behind the answer: where the materials cost is declared when it is
 * known, and what stops the calculation when it is not. When prices include VAT, GOBL keeps the
 * line totals with the tax in them and takes it off only the invoice total (core v0.505.0), so
 * the line totals are not the base.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Share}
 */
export function materialsShare(invoice, facts) {
  if (invoice.tax?.prices_include) {
    return { status: "unknown", why: "prices-include-tax", paths: ["$.tax.prices_include"] };
  }
  const adjustments = [];
  if ((invoice.discounts ?? []).length > 0) {
    adjustments.push("$.discounts");
  }
  if ((invoice.charges ?? []).length > 0) {
    adjustments.push("$.charges");
  }
  if (adjustments.length > 0) {
    return { status: "unknown", why: "adjustments", paths: adjustments };
  }

  const unsure = facts.lines.filter((line) => line.operation === null);
  if (unsure.length > 0) {
    const paths = unsure.map((line) => `$.lines[${line.index}].item.meta.construction-operation`);
    return { status: "unknown", why: "unknown-operation", paths };
  }

  const operation = facts.lines.filter((line) => line.operation === "main");
  const unlabelled = operation.filter((line) => line.cost === undefined);
  if (unlabelled.length > 0) {
    const paths = unlabelled.map((line) => `$.lines[${line.index}].item.meta.construction-cost`);
    return { status: "unknown", why: "unlabelled", paths };
  }

  /** @type {{ line: LineFacts, total: Decimal }[]} */
  const priced = [];
  for (const line of operation) {
    const total = parseDecimal(invoice.lines?.[line.index]?.total);
    if (total === null) {
      return {
        status: "unknown",
        why: "unreadable-total",
        paths: [`$.lines[${line.index}].total`],
      };
    }
    priced.push({ line, total });
  }
  const base = sumDecimals(priced.map((entry) => entry.total));
  if (base.units <= 0n) {
    const paths = priced.map((entry) => `$.lines[${entry.line.index}].total`);
    return { status: "unknown", why: "no-base", paths };
  }

  const materials = priced.filter((entry) => entry.line.cost === "materials");
  const costs = materials.map((entry) => entry.line.materialsCost);
  if (!costs.every((cost) => cost !== undefined)) {
    return {
      status: "unknown",
      why: "missing-cost",
      paths: costPaths(materials.filter((entry) => entry.line.materialsCost === undefined)),
      base,
      invoicedMaterials: sumDecimals(materials.map((entry) => entry.total)),
    };
  }
  return { status: "known", base, materialsCost: sumDecimals(costs), paths: costPaths(materials) };
}
