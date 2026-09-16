// @ts-check
import { describeAllowed, isAllowed } from "./definitions.mjs";
import { parseDecimal, sumDecimals } from "./money.mjs";

/**
 * @typedef {import("./definitions.mjs").Definition} Definition
 * @typedef {import("./money.mjs").Decimal} Decimal
 */

/**
 * The parts of a built GOBL line the checker reads.
 * @typedef {object} LineView
 * @property {{ meta?: Record<string, string> }} item
 * @property {import("@invopop/gobl").tax.Combo[]} [taxes]
 * @property {string} [total]
 */

/**
 * The parts of a built GOBL invoice the checker reads. A full `bill.Invoice` fits it.
 * @typedef {object} InvoiceView
 * @property {string} [type]
 * @property {Record<string, string>} [meta]
 * @property {LineView[]} [lines]
 * @property {{ taxes?: unknown[] }[]} [discounts]
 * @property {unknown[]} [charges]
 * @property {{ text: string }[]} [notes]
 */

/**
 * @typedef {object} RejectedFact
 * @property {string} key
 * @property {string} path
 * @property {string} value
 * @property {Definition} definition
 */

/**
 * @typedef {object} LineFacts
 * @property {number} index position in `invoice.lines`
 * @property {string} operation `main` unless the line declares another operation
 * @property {string | undefined} cost the valid `construction-cost`, if any
 * @property {Decimal | undefined} materialsCost the valid `materials-cost`, if any
 */

/**
 * @typedef {object} Facts
 * @property {boolean} declared whether any construction fact is present, valid or not
 * @property {Map<string, string>} values the valid invoice-level facts
 * @property {RejectedFact[]} rejected facts whose value is not allowed
 * @property {LineFacts[]} lines one entry per invoice line
 */

/**
 * @typedef {{ status: "known", base: Decimal, materialsCost: Decimal }} ShareKnown
 * @typedef {{ status: "unknown", why: "missing-cost", paths: string[], base: Decimal, invoicedMaterials: Decimal }} ShareWithoutCost
 * @typedef {{ status: "unknown", why: "adjustments" | "unlabelled" | "unreadable-total" | "no-base", paths: string[] }} ShareUnreadable
 * @typedef {ShareKnown | ShareWithoutCost | ShareUnreadable} Share
 */

/**
 * @param {Record<string, string> | undefined} meta
 * @param {Definition[]} definitions
 * @param {string} prefix the JSON path of `meta`
 * @returns {{ values: Map<string, string>, rejected: RejectedFact[] }}
 */
function readMeta(meta, definitions, prefix) {
  /** @type {Map<string, string>} */
  const values = new Map();
  /** @type {RejectedFact[]} */
  const rejected = [];
  for (const definition of definitions) {
    if (meta === undefined || !Object.hasOwn(meta, definition.key)) {
      continue;
    }
    const value = meta[definition.key];
    if (isAllowed(definition, value)) {
      values.set(definition.key, value);
    } else {
      const path = `${prefix}.${definition.key}`;
      rejected.push({ key: definition.key, path, value: String(value), definition });
    }
  }
  return { values, rejected };
}

/**
 * Reads the construction facts declared in `meta`, keeping valid and invalid values apart.
 * @param {InvoiceView} invoice
 * @param {Definition[]} definitions
 * @returns {Facts}
 */
export function readFacts(invoice, definitions) {
  const invoiceDefinitions = definitions.filter((definition) => definition.level === "invoice");
  const itemDefinitions = definitions.filter((definition) => definition.level === "item");
  const head = readMeta(invoice.meta, invoiceDefinitions, "$.meta");
  const rejected = [...head.rejected];
  let declared = head.values.size > 0 || head.rejected.length > 0;
  /** @type {LineFacts[]} */
  const lines = [];
  for (const [index, line] of (invoice.lines ?? []).entries()) {
    const item = readMeta(line.item.meta, itemDefinitions, `$.lines[${index}].item.meta`);
    rejected.push(...item.rejected);
    declared = declared || item.values.size > 0 || item.rejected.length > 0;
    const materialsCost = item.values.get("materials-cost");
    lines.push({
      index,
      operation: item.values.get("construction-operation") ?? "main",
      cost: item.values.get("construction-cost"),
      materialsCost:
        materialsCost === undefined ? undefined : (parseDecimal(materialsCost) ?? undefined),
    });
  }
  return { declared, values: head.values, rejected, lines };
}

/**
 * The values of invoice-level facts in the order asked, or a path and a reason for each one
 * that is missing or not valid.
 * @param {Facts} facts
 * @param {string[]} keys
 * @returns {{ ok: true, values: string[] } | { ok: false, paths: string[], reasons: string[] }}
 */
export function requireFacts(facts, keys) {
  /** @type {string[]} */
  const values = [];
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const reasons = [];
  for (const key of keys) {
    const value = facts.values.get(key);
    if (value !== undefined) {
      values.push(value);
      continue;
    }
    const path = `$.meta.${key}`;
    const rejected = facts.rejected.find((fact) => fact.path === path);
    paths.push(path);
    reasons.push(
      rejected
        ? `${key} is "${rejected.value}", which is not ${describeAllowed(rejected.definition)}`
        : `${key} is not declared`,
    );
  }
  return paths.length === 0 ? { ok: true, values } : { ok: false, paths, reasons };
}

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
  const withoutCost = materials.filter((entry) => entry.line.materialsCost === undefined);
  if (withoutCost.length > 0) {
    return {
      status: "unknown",
      why: "missing-cost",
      paths: withoutCost.map((entry) => `$.lines[${entry.line.index}].item.meta.materials-cost`),
      base,
      invoicedMaterials: sumDecimals(materials.map((entry) => entry.total)),
    };
  }
  const costs = materials.flatMap((entry) =>
    entry.line.materialsCost ? [entry.line.materialsCost] : [],
  );
  return { status: "known", base, materialsCost: sumDecimals(costs) };
}
