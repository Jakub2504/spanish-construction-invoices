// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { exceedsPercent, formatPercent, parseDecimal, sumDecimals } from "../src/money.mjs";

/**
 * @param {string} text
 * @returns {import("../src/money.mjs").Decimal}
 */
function dec(text) {
  const value = parseDecimal(text);
  assert.ok(value, `not a decimal: ${text}`);
  return value;
}

describe("parseDecimal", () => {
  test("reads an amount as exact units and scale", () => {
    assert.deepEqual(parseDecimal("4050.00"), { units: 405000n, scale: 2 });
    assert.deepEqual(parseDecimal("10"), { units: 10n, scale: 0 });
    assert.deepEqual(parseDecimal("-12.5"), { units: -125n, scale: 1 });
  });

  test("returns null for anything that is not a plain decimal", () => {
    for (const text of ["", "1,5", "1.", ".5", "1e3", "12 EUR", "abc"]) {
      assert.equal(parseDecimal(text), null, text);
    }
    assert.equal(parseDecimal(12.5), null);
    assert.equal(parseDecimal(undefined), null);
  });
});

describe("sumDecimals", () => {
  test("adds values with different scales without rounding", () => {
    assert.deepEqual(sumDecimals([dec("0.1"), dec("0.20"), dec("3")]), { units: 330n, scale: 2 });
  });

  test("the sum of nothing is zero", () => {
    assert.deepEqual(sumDecimals([]), { units: 0n, scale: 0 });
  });
});

describe("exceedsPercent", () => {
  test("exactly 40% does not exceed 40%", () => {
    assert.equal(exceedsPercent(dec("4000.00"), dec("10000.00"), 40n), false);
  });

  test("one cent more does", () => {
    assert.equal(exceedsPercent(dec("4000.01"), dec("10000.00"), 40n), true);
  });

  test("compares values written with different scales", () => {
    assert.equal(exceedsPercent(dec("4000"), dec("10000.000"), 40n), false);
    assert.equal(exceedsPercent(dec("4600"), dec("10000.000"), 40n), true);
  });
});

describe("formatPercent", () => {
  test("shows two decimals, rounded up so a share over a limit never shows as the limit", () => {
    assert.equal(formatPercent(dec("4000.01"), dec("10000.00")), "40.01%");
    assert.equal(formatPercent(dec("4600.00"), dec("10000.00")), "46.00%");
    assert.equal(formatPercent(dec("1"), dec("3")), "33.34%");
    assert.equal(formatPercent(dec("2"), dec("3")), "66.67%");
    assert.equal(formatPercent(dec("0"), dec("500.00")), "0.00%");
  });

  test("puts the sign of a negative share in front of its size, which is rounded up", () => {
    assert.equal(formatPercent(dec("-1362.00"), dec("10000.00")), "-13.62%");
    assert.equal(formatPercent(dec("-4000.01"), dec("10000.00")), "-40.01%");
  });
});
