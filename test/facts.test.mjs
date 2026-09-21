// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { flagFacts, readFacts, requireFacts } from "../src/facts.mjs";
import { DEFINITIONS, general, line, reduced, renovationFacts } from "../test-helpers/invoice.mjs";

describe("readFacts", () => {
  test("an invoice without construction facts declares nothing", () => {
    const facts = readFacts({ lines: [line("100.00", general())] }, DEFINITIONS);
    assert.equal(facts.declared, false);
    assert.equal(facts.values.size, 0);
    assert.deepEqual(facts.rejected, []);
    assert.deepEqual(facts.lines, [
      { index: 0, operation: "main", cost: undefined, materialsCost: undefined },
    ]);
  });

  test("keeps valid invoice facts and ignores keys it does not know", () => {
    const facts = readFacts({ meta: { ...renovationFacts(), "project-code": "X-1" } }, DEFINITIONS);
    assert.equal(facts.declared, true);
    assert.equal(facts.values.get("construction-work"), "renovation");
    assert.equal(facts.values.get("works-started"), "2026-06-01");
    assert.equal(facts.values.has("project-code"), false);
  });

  test("sets invalid values aside, with their path", () => {
    const facts = readFacts({ meta: { "customer-kind": "company" } }, DEFINITIONS);
    assert.equal(facts.declared, true);
    assert.equal(facts.values.has("customer-kind"), false);
    assert.deepEqual(
      facts.rejected.map(({ key, path, value }) => ({ key, path, value })),
      [{ key: "customer-kind", path: "$.meta.customer-kind", value: "company" }],
    );
  });

  test("reads each line's cost, materials cost and operation", () => {
    const facts = readFacts(
      {
        lines: [
          line("4000.00", reduced(), {
            "construction-cost": "materials",
            "materials-cost": "3200.00",
          }),
          line("500.00", general(), { "construction-operation": "appliance-sale" }),
          line("10.00", reduced(), { "materials-cost": "cheap" }),
        ],
      },
      DEFINITIONS,
    );
    assert.equal(facts.declared, true);
    assert.deepEqual(facts.lines, [
      {
        index: 0,
        operation: "main",
        cost: "materials",
        materialsCost: { units: 320000n, scale: 2 },
      },
      { index: 1, operation: "appliance-sale", cost: undefined, materialsCost: undefined },
      { index: 2, operation: "main", cost: undefined, materialsCost: undefined },
    ]);
    assert.deepEqual(
      facts.rejected.map((fact) => fact.path),
      ["$.lines[2].item.meta.materials-cost"],
    );
  });

  test("does not put a line whose operation is not valid in main", () => {
    const facts = readFacts(
      { lines: [line("500.00", general(), { "construction-operation": "appliance_sale" })] },
      DEFINITIONS,
    );
    assert.equal(facts.lines[0].operation, null);
    assert.deepEqual(
      facts.rejected.map((fact) => fact.path),
      ["$.lines[0].item.meta.construction-operation"],
    );
  });
});

describe("requireFacts", () => {
  test("returns the values in the order asked when every fact is valid", () => {
    const facts = readFacts({ meta: renovationFacts() }, DEFINITIONS);
    assert.deepEqual(requireFacts(facts, ["works-started", "construction-work"]), {
      ok: true,
      values: ["2026-06-01", "renovation"],
    });
  });

  test("explains each fact that is missing or not valid", () => {
    const facts = readFacts(
      { meta: { "construction-work": "renovation", "customer-role": "boss" } },
      DEFINITIONS,
    );
    assert.deepEqual(requireFacts(facts, ["construction-work", "customer-role", "customer-kind"]), {
      ok: false,
      paths: ["$.meta.customer-role", "$.meta.customer-kind"],
      reasons: [
        'customer-role is "boss", which is not developer, main-contractor, subcontractor or other',
        "customer-kind is not declared",
      ],
    });
  });
});

describe("flagFacts", () => {
  test("gives a path and a reason for each fact declared with a flagged value, in the order of the flags", () => {
    const meta = {
      "customer-role": "other",
      "customer-kind": "private-individual",
      "construction-work": "renovation",
    };
    const flags = {
      "construction-work": { renovation: "it is a renovation", other: "it is other work" },
      "customer-kind": { business: "it is a business" },
      "customer-role": { other: "it has another role" },
      "dwelling-use": { other: "it is not private" },
    };
    assert.deepEqual(flagFacts(readFacts({ meta }, DEFINITIONS), flags), {
      paths: ["$.meta.construction-work", "$.meta.customer-role"],
      reasons: ["it is a renovation", "it has another role"],
    });
  });
});
