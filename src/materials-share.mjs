// @ts-check
import { parseDecimal, sumDecimals } from "./money.mjs";

/**
 * @typedef {import("./facts.mjs").Facts} Facts
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./facts.mjs").LineFacts} LineFacts
 * @typedef {import("./money.mjs").Decimal} Decimal
 */

/**
 * @typedef {{ status: "known", base: Decimal, materialsCost: Decimal }} ShareKnown
 * @typedef {{ status: "unknown", why: "missing-cost", paths: string[], base: Decimal, invoicedMaterials: Decimal }} ShareWithoutCost
 * @typedef {{ status: "unknown", why: "adjustments" | "unlabelled" | "unreadable-total" | "no-base", paths: string[] }} ShareUnreadable
 * @typedef {ShareKnown | ShareWithoutCost | ShareUnreadable} Share
 */

/**
 * The base and the materials cost of the construction operation (`main`), or why they cannot be known.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Share}
 */
export function materialsShare(invoice, facts) {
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
      paths: materials
        .filter((entry) => entry.line.materialsCost === undefined)
        .map((entry) => `$.lines[${entry.line.index}].item.meta.materials-cost`),
      base,
      invoicedMaterials: sumDecimals(materials.map((entry) => entry.total)),
    };
  }
  return { status: "known", base, materialsCost: sumDecimals(costs) };
}
