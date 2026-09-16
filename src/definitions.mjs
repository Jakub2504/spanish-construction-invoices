// @ts-check
import { readFileSync } from "node:fs";

/**
 * @typedef {{ en: string, es: string }} I18n
 * @typedef {{ code: string, name: I18n }} DefinitionValue
 * @typedef {{ title: I18n, url: string }} DefinitionSource
 */

/**
 * A fact this repository reads from `meta`. It has the shape of a GOBL `cbc.Definition`,
 * plus the level it lives at and the format of its value.
 * @typedef {object} Definition
 * @property {string} key
 * @property {"invoice" | "item"} level
 * @property {"code" | "date" | "decimal" | "key"} format
 * @property {I18n} name
 * @property {I18n} desc
 * @property {DefinitionValue[]} [values]
 * @property {DefinitionSource[]} sources
 */

const KEY = /^(?:[a-z]|[a-z0-9][a-z0-9-+]*[a-z0-9])$/;
const AMOUNT = /^\d+(?:\.\d{1,2})?$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The fact definitions shipped in `conventions/facts.json`.
 * @returns {Definition[]}
 */
export function loadDefinitions() {
  return JSON.parse(readFileSync(new URL("../conventions/facts.json", import.meta.url), "utf8"));
}

/**
 * @param {string} text
 * @returns {boolean}
 */
function isCalendarDate(text) {
  const match = DATE.exec(text);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Whether `value` is a valid value for `definition`.
 * @param {Definition} definition
 * @param {unknown} value
 * @returns {boolean}
 */
export function isAllowed(definition, value) {
  if (typeof value !== "string") {
    return false;
  }
  switch (definition.format) {
    case "code":
      return (definition.values ?? []).some((allowed) => allowed.code === value);
    case "date":
      return isCalendarDate(value);
    case "decimal":
      return AMOUNT.test(value);
    case "key":
      return KEY.test(value);
    default:
      return false;
  }
}

/**
 * The allowed values in words, for messages.
 * @param {Definition} definition
 * @returns {string}
 */
export function describeAllowed(definition) {
  switch (definition.format) {
    case "code": {
      const codes = (definition.values ?? []).map((value) => value.code);
      if (codes.length < 2) {
        return codes.join("");
      }
      return `${codes.slice(0, -1).join(", ")} or ${codes.at(-1)}`;
    }
    case "date":
      return "a date written as YYYY-MM-DD";
    case "decimal":
      return "an amount such as 3200.00";
    default:
      return "a lowercase key such as main";
  }
}
