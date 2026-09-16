// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { materialsShare, readFacts, requireFacts } from "../src/facts.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationFacts,
  renovationInvoice,
} from "../test-helpers/invoice.mjs";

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

describe("materialsShare", () => {
  test("adds up the base and the declared materials cost of the operation", () => {
    const invoice = renovationInvoice();
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "known",
      base: { units: 1000000n, scale: 2 },
      materialsCost: { units: 320000n, scale: 2 },
    });
  });

  test("uses each line's total after its own discount", () => {
    const invoice = renovationInvoice({
      lines: [
        line("6000.00", reduced(), { "construction-cost": "labour" }),
        line("4050.00", reduced(), {
          "construction-cost": "materials",
          "materials-cost": "3000.00",
        }),
      ],
    });
    const share = materialsShare(invoice, readFacts(invoice, DEFINITIONS));
    assert.ok(share.status === "known");
    assert.deepEqual(share.base, { units: 1005000n, scale: 2 });
  });

  test("leaves out the lines of other operations", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", reduced(), { "construction-cost": "labour" }),
        line("500.00", general(), { "construction-operation": "appliance-sale" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "known",
      base: { units: 100000n, scale: 2 },
      materialsCost: { units: 0n, scale: 0 },
    });
  });

  test("cannot judge while a line of the operation is not labelled", () => {
    const invoice = renovationInvoice({ lines: [line("1000.00", reduced())] });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "unlabelled",
      paths: ["$.lines[0].item.meta.construction-cost"],
    });
  });

  test("without the materials cost, reports what the materials were invoiced at", () => {
    const invoice = renovationInvoice({
      lines: [
        line("5000.00", reduced(), { "construction-cost": "labour" }),
        line("5000.00", reduced(), { "construction-cost": "materials" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "missing-cost",
      paths: ["$.lines[1].item.meta.materials-cost"],
      base: { units: 1000000n, scale: 2 },
      invoicedMaterials: { units: 500000n, scale: 2 },
    });
  });

  test("cannot split invoice-level discounts or charges", () => {
    const invoice = renovationInvoice({ discounts: [{}], charges: [{}] });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "adjustments",
      paths: ["$.discounts", "$.charges"],
    });
  });

  test("cannot judge an unreadable total or an operation without a positive base", () => {
    const unreadable = renovationInvoice({
      lines: [line("n/a", reduced(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(materialsShare(unreadable, readFacts(unreadable, DEFINITIONS)), {
      status: "unknown",
      why: "unreadable-total",
      paths: ["$.lines[0].total"],
    });
    const zero = renovationInvoice({
      lines: [line("0.00", reduced(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(materialsShare(zero, readFacts(zero, DEFINITIONS)), {
      status: "unknown",
      why: "no-base",
      paths: ["$.lines[0].total"],
    });
  });
});
