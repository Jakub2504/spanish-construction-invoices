// @ts-check

/**
 * An exact decimal: `units` times ten to the power of minus `scale`.
 * @typedef {{ units: bigint, scale: number }} Decimal
 */

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/**
 * Reads a decimal written as text, such as "4050.00", without floating point.
 * @param {unknown} text
 * @returns {Decimal | null} null when the text is not a plain decimal
 */
export function parseDecimal(text) {
  if (typeof text !== "string") {
    return null;
  }
  const match = DECIMAL.exec(text);
  if (!match) {
    return null;
  }
  const [, sign, whole, fraction = ""] = match;
  return { units: BigInt(`${sign}${whole}${fraction}`), scale: fraction.length };
}

/**
 * @param {Decimal} value
 * @param {number} scale not smaller than `value.scale`
 * @returns {bigint}
 */
function unitsAt(value, scale) {
  return value.units * 10n ** BigInt(scale - value.scale);
}

/**
 * Adds decimals exactly. The result keeps the largest scale.
 * @param {Decimal[]} values
 * @returns {Decimal}
 */
export function sumDecimals(values) {
  const scale = Math.max(0, ...values.map((value) => value.scale));
  let units = 0n;
  for (const value of values) {
    units += unitsAt(value, scale);
  }
  return { units, scale };
}

/**
 * Whether `part` is more than `percent` per cent of `whole`. `whole` must be positive.
 * @param {Decimal} part
 * @param {Decimal} whole
 * @param {bigint} percent
 * @returns {boolean}
 */
export function exceedsPercent(part, whole, percent) {
  const scale = Math.max(part.scale, whole.scale);
  return unitsAt(part, scale) * 100n > unitsAt(whole, scale) * percent;
}

/**
 * `part` as a percentage of `whole`, with two decimals rounded up, so a share
 * just over a limit such as 40% never shows as "40.00%".
 * A negative `part` keeps its sign in front and its size is rounded up. `whole` must be positive.
 * @param {Decimal} part
 * @param {Decimal} whole
 * @returns {string} for example "46.00%"
 */
export function formatPercent(part, whole) {
  const scale = Math.max(part.scale, whole.scale);
  const partUnits = unitsAt(part, scale);
  const wholeUnits = unitsAt(whole, scale);
  const size = partUnits < 0n ? -partUnits : partUnits;
  const basisPoints = (size * 10000n + wholeUnits - 1n) / wholeUnits;
  const hundredths = String(basisPoints % 100n).padStart(2, "0");
  return `${partUnits < 0n ? "-" : ""}${basisPoints / 100n}.${hundredths}%`;
}
