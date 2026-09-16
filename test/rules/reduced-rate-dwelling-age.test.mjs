// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateDwellingAge as rule } from "../../src/rules/reduced-rate-dwelling-age.mjs";
import { DEFINITIONS, general, line, renovationWith } from "../../test-helpers/invoice.mjs";

/**
 * Runs the rule on a qualifying renovation with some facts changed or left out.
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 */
function run(changes, leaveOut = []) {
  const invoice = renovationWith(changes, leaveOut);
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-dwelling-age", () => {
  test("says nothing when the works started two years or more after the dwelling was finished", () => {
    assert.deepEqual(run({}), []);
    assert.deepEqual(run({ "dwelling-finished": "2024-06-01", "works-started": "2026-06-01" }), []);
  });

  test("warns when the works started even one day before the two years", () => {
    assert.deepEqual(run({ "dwelling-finished": "2024-06-01", "works-started": "2026-05-31" }), [
      {
        code: "SCI-REDUCED-RATE-02",
        rule: "reduced-rate-dwelling-age",
        severity: "warn",
        paths: ["$.meta.dwelling-finished", "$.meta.works-started"],
        message:
          "The works started on 2026-05-31, less than two years after the dwelling was finished on 2024-06-01. The reduced rate for a renovation needs at least two years.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
    // 9999-12-31 is a placeholder some systems use for an unknown date: it is still a date.
    assert.deepEqual(
      run({ "dwelling-finished": "9999-12-31" }).map((finding) => finding.message),
      [
        "The works started on 2026-06-01, before the dwelling was finished on 9999-12-31. The reduced rate for a renovation needs at least two years.",
      ],
    );
  });

  test("counts two years from 29 February until 28 February", () => {
    assert.deepEqual(run({ "dwelling-finished": "2024-02-29", "works-started": "2026-02-28" }), []);
    assert.equal(
      run({ "dwelling-finished": "2024-02-29", "works-started": "2026-02-27" })[0]?.severity,
      "warn",
    );
  });

  test("cannot judge when a date is missing or not valid", () => {
    const findings = run({ "dwelling-finished": "2004-13-01" }, ["works-started"]);
    assert.deepEqual(
      findings.map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "unknown",
          paths: ["$.meta.dwelling-finished", "$.meta.works-started"],
          message:
            'The two-year condition cannot be checked: dwelling-finished is "2004-13-01", which is not a date written as YYYY-MM-DD; works-started is not declared.',
        },
      ],
    );
  });

  test("does not run when no renovation is claimed at the reduced rate", () => {
    assert.deepEqual(
      run({ "construction-work": "construction", "dwelling-finished": "2026-01-01" }),
      [],
    );
    const generalRate = {
      ...renovationWith({ "dwelling-finished": "2026-01-01" }),
      lines: [line("10000.00", general(), { "construction-cost": "labour" })],
    };
    assert.deepEqual(rule.run(generalRate, readFacts(generalRate, DEFINITIONS)), []);
  });
});
