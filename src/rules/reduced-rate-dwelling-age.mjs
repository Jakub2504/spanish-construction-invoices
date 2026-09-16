// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-02",
  id: "reduced-rate-dwelling-age",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * The same date two years later, as a time value. Years count from date to date and, when the
 * month they end in has no such day, as with 29 February, they end on its last day (Código Civil,
 * art. 5.1: https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763#art5). Not text: two years after
 * 9998 the year has five digits, and "10000-..." sorts before "2026-..." as text.
 * @param {string} date a valid YYYY-MM-DD date
 * @returns {number} milliseconds since 1970-01-01 UTC, at the start of that day
 */
function twoYearsAfter(date) {
  const [year, month, day] = date.split("-").map(Number);
  const lastDayOfMonth = new Date(Date.UTC(year + 2, month, 0)).getUTCDate();
  return Date.UTC(year + 2, month - 1, Math.min(day, lastDayOfMonth));
}

/**
 * Condition b) of art. 91.Uno.2.10º: the construction or rehabilitation of the dwelling must
 * have finished at least two years before the works started.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (!claimsRenovationReducedRate(invoice, facts)) {
    return [];
  }
  const dates = requireFacts(facts, ["dwelling-finished", "works-started"]);
  if (!dates.ok) {
    const message = `The two-year condition cannot be checked: ${dates.reasons.join("; ")}.`;
    return [makeFinding(INFO, "unknown", dates.paths, message)];
  }
  const [finished, started] = dates.values;
  const startedAt = Date.parse(started);
  if (startedAt >= twoYearsAfter(finished)) {
    return [];
  }
  const when = startedAt < Date.parse(finished) ? "before" : "less than two years after";
  const message = `The works started on ${started}, ${when} the dwelling was finished on ${finished}. The reduced rate for a renovation needs at least two years.`;
  return [makeFinding(INFO, "warn", ["$.meta.dwelling-finished", "$.meta.works-started"], message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateDwellingAge = { ...INFO, needsFacts: true, run };
