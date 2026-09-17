// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reverseChargeScope as rule } from "../../src/rules/reverse-charge-scope.mjs";
import {
  DEFINITIONS,
  general,
  line,
  subcontractFacts,
  subcontractInvoice,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

/** @param {Record<string, string>} changes */
function subcontractWith(changes) {
  return subcontractInvoice({ meta: { ...subcontractFacts(), ...changes } });
}

const LAW =
  "Reverse charge in construction covers urbanisation, construction and rehabilitation work invoiced to a business acting as the developer, the main contractor or a subcontractor.";

describe("reverse-charge-scope", () => {
  test("says nothing for urbanisation, construction or rehabilitation work for the chain", () => {
    assert.deepEqual(run(subcontractInvoice()), []);
    assert.deepEqual(
      run(subcontractWith({ "construction-work": "rehabilitation", "customer-role": "developer" })),
      [],
    );
    assert.deepEqual(
      run(
        subcontractWith({ "construction-work": "urbanization", "customer-role": "subcontractor" }),
      ),
      [],
    );
  });

  test("warns when reverse charge is used for a renovation", () => {
    assert.deepEqual(run(subcontractWith({ "construction-work": "renovation" })), [
      {
        code: "SCI-REVERSE-CHARGE-01",
        rule: "reverse-charge-scope",
        severity: "warn",
        paths: ["$.meta.construction-work"],
        message: `${LAW} Here: the work is declared as a renovation.`,
        sources: [
          {
            title: "Ley 37/1992, art. 84.Uno.2º.f",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a84",
          },
        ],
      },
    ]);
  });

  test("warns when the customer does not act as a business", () => {
    // A community of owners that has its building rehabilitated, as in DGT ruling V1576-25.
    const community = subcontractWith({
      "construction-work": "rehabilitation",
      "customer-kind": "community-of-owners",
      "customer-role": "developer",
    });
    assert.deepEqual(
      run(community).map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "warn",
          paths: ["$.meta.customer-kind"],
          message: `${LAW} Here: the customer is a community of owners.`,
        },
      ],
    );
    assert.deepEqual(
      run(subcontractWith({ "customer-kind": "private-individual" })).map(
        (finding) => finding.message,
      ),
      [`${LAW} Here: the customer is a private individual.`],
    );
  });

  test("names every problem at once", () => {
    const [finding] = run(
      subcontractWith({
        "construction-work": "other",
        "customer-kind": "private-individual",
        "customer-role": "other",
      }),
    );
    assert.deepEqual(finding?.paths, [
      "$.meta.construction-work",
      "$.meta.customer-kind",
      "$.meta.customer-role",
    ]);
    assert.equal(
      finding?.message,
      `${LAW} Here: the work is declared as neither urbanisation, construction nor rehabilitation; the customer is a private individual; the customer is not the developer, the main contractor or a subcontractor.`,
    );
  });

  test("does not run without reverse charge", () => {
    const invoice = subcontractInvoice({
      meta: { ...subcontractFacts(), "construction-work": "renovation" },
      lines: [line("100.00", general(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(run(invoice), []);
  });
});
