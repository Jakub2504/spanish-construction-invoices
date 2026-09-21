// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../src/facts.mjs";
import { materialsShare } from "../src/materials-share.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationInvoice,
} from "../test-helpers/invoice.mjs";

describe("materialsShare", () => {
  test("adds up the base and the declared materials cost of the operation, and says where the cost is", () => {
    const invoice = renovationInvoice();
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "known",
      base: { units: 1000000n, scale: 2 },
      materialsCost: { units: 320000n, scale: 2 },
      paths: ["$.lines[1].item.meta.materials-cost"],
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
      paths: [],
    });
  });

  test("cannot judge while a line's operation is not valid, because the line could be part of the work", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", reduced(), { "construction-cost": "labour" }),
        line("500.00", general(), { "construction-operation": "appliance_sale" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "unknown-operation",
      paths: ["$.lines[1].item.meta.construction-operation"],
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

  test("without a materials cost, points at the lines that lack it and reports what the materials were invoiced at", () => {
    const invoice = renovationInvoice({
      lines: [
        line("5000.00", reduced(), { "construction-cost": "labour" }),
        line("3000.00", reduced(), {
          "construction-cost": "materials",
          "materials-cost": "2000.00",
        }),
        line("2000.00", reduced(), { "construction-cost": "materials" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "missing-cost",
      paths: ["$.lines[2].item.meta.materials-cost"],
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

  test("cannot judge when the prices include VAT, because then the line totals are not the base", () => {
    const invoice = renovationInvoice({ tax: { prices_include: "VAT" } });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "prices-include-tax",
      paths: ["$.tax.prices_include"],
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
