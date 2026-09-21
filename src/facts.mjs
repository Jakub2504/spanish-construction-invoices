// @ts-check
import { describeAllowed, isAllowed } from "./definitions.mjs";
import { parseDecimal } from "./money.mjs";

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
 * @property {{ prices_include?: string }} [tax]
 * @property {{ taxes?: import("@invopop/gobl").tax.Combo[] }[]} [discounts]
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
 * @property {string | null} operation `main` unless the line declares another operation, and
 *   null when the operation it declares is not valid, because the line could belong to any of them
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
    const badOperation = item.rejected.some((fact) => fact.key === "construction-operation");
    lines.push({
      index,
      operation: badOperation ? null : (item.values.get("construction-operation") ?? "main"),
      cost: item.values.get("construction-cost"),
      materialsCost: parseDecimal(item.values.get("materials-cost")) ?? undefined,
    });
  }
  return { declared, values: head.values, rejected, lines };
}

/**
 * Why a fact was rejected, naming the value it has.
 * @param {RejectedFact} fact
 * @returns {string}
 */
export function describeRejected(fact) {
  return `${fact.key} is "${fact.value}", which is not ${describeAllowed(fact.definition)}`;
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
    reasons.push(rejected ? describeRejected(rejected) : `${key} is not declared`);
  }
  return paths.length === 0 ? { ok: true, values } : { ok: false, paths, reasons };
}

/**
 * A path and a reason for each valid invoice-level fact whose value `flags` lists.
 * @param {Facts} facts
 * @param {Record<string, Record<string, string>>} flags for each key, the values to flag and why
 * @returns {{ paths: string[], reasons: string[] }}
 */
export function flagFacts(facts, flags) {
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const reasons = [];
  for (const [key, reasonByValue] of Object.entries(flags)) {
    const value = facts.values.get(key);
    if (value !== undefined && Object.hasOwn(reasonByValue, value)) {
      paths.push(`$.meta.${key}`);
      reasons.push(reasonByValue[value]);
    }
  }
  return { paths, reasons };
}
