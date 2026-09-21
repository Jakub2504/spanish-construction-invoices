// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateMaterialShare as rule } from "../../src/rules/reduced-rate-material-share.mjs";
import {
  atGeneralRate,
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationInvoice,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

/**
 * A renovation with a base of 10000.00, half of it invoiced as materials.
 * @param {Record<string, string>} materialsMeta the item meta of the materials line
 */
function halfMaterials(materialsMeta) {
  return renovationInvoice({
    lines: [
      line("5000.00", reduced(), { "construction-cost": "labour" }),
      line("5000.00", reduced(), materialsMeta),
    ],
  });
}

describe("reduced-rate-material-share", () => {
  test("says nothing when the materials cost 40% of the base or less", () => {
    assert.deepEqual(run(renovationInvoice()), []);
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4000.00" })),
      [],
    );
  });

  test("warns when the declared cost is above 40% of the base", () => {
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4600.00" })),
      [
        {
          code: "SCI-REDUCED-RATE-01",
          rule: "reduced-rate-material-share",
          severity: "warn",
          paths: ["$.lines[1].item.meta.materials-cost"],
          message:
            "Materials cost 46.00% of the operation's base. The reduced rate for a renovation allows 40% at most.",
          sources: [
            {
              title: "Ley 37/1992, art. 91.Uno.2.10º",
              url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
            },
          ],
        },
      ],
    );
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4000.01" })).map(
        (finding) => finding.message,
      ),
      [
        "Materials cost 40.01% of the operation's base. The reduced rate for a renovation allows 40% at most.",
      ],
    );
  });

  test("looks at what the materials cost, not at what they are invoiced at", () => {
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "3900.00" })),
      [],
    );
  });

  test("without the cost, cannot judge and shows the invoiced share instead", () => {
    const findings = run(halfMaterials({ "construction-cost": "materials" }));
    assert.deepEqual(
      findings.map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "unknown",
          paths: ["$.lines[1].item.meta.materials-cost"],
          message:
            "The cost of the materials is not declared. Invoiced, they are 50.00% of the base, but the limit is on what they cost, which can be less.",
        },
      ],
    );
  });

  test("cannot judge unlabelled lines or invoice-level discounts", () => {
    const unlabelled = renovationInvoice({ lines: [line("1000.00", reduced())] });
    assert.deepEqual(
      run(unlabelled).map((finding) => finding.message),
      [
        "Some lines of the operation have no valid construction-cost. Any of them could be materials, so the 40% limit cannot be checked.",
      ],
    );
    assert.deepEqual(
      run(renovationInvoice({ discounts: [{}] })).map((finding) => finding.message),
      [
        "The invoice has invoice-level discounts or charges. They cannot be split between labour and materials, so the 40% limit cannot be checked.",
      ],
    );
  });

  test("names each value that is not valid", () => {
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4.600,00" })).map(
        (finding) => finding.message,
      ),
      [
        'The cost of the materials is missing or not valid. materials-cost is "4.600,00", which is not an amount such as 3200.00. Invoiced, they are 50.00% of the base, but the limit is on what they cost, which can be less.',
      ],
    );
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "material" })).map((finding) => finding.message),
      [
        'Some lines of the operation have no valid construction-cost. Any of them could be materials, so the 40% limit cannot be checked. construction-cost is "material", which is not labour, materials or other.',
      ],
    );
    const operation = renovationInvoice({
      lines: [
        line("6000.00", reduced(), { "construction-cost": "labour" }),
        line("500.00", general(), { "construction-operation": "appliance_sale" }),
      ],
    });
    assert.deepEqual(
      run(operation).map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "unknown",
          paths: ["$.lines[1].item.meta.construction-operation"],
          message:
            'Some lines have a construction-operation that is not valid. They could be part of the construction work, so the 40% limit cannot be checked. construction-operation is "appliance_sale", which is not a lowercase key such as main.',
        },
      ],
    );
  });

  test("cannot judge an invoice whose prices include VAT", () => {
    assert.deepEqual(
      run(renovationInvoice({ tax: { prices_include: "VAT" } })).map(
        ({ severity, paths, message }) => ({
          severity,
          paths,
          message,
        }),
      ),
      [
        {
          severity: "unknown",
          paths: ["$.tax.prices_include"],
          message:
            "The prices include VAT, so the line totals are not the taxable base and the 40% limit cannot be checked.",
        },
      ],
    );
  });

  test("does not run without a renovation at the reduced rate, or on credit and debit notes", () => {
    const tooMuchMaterial = halfMaterials({
      "construction-cost": "materials",
      "materials-cost": "4600.00",
    });
    assert.deepEqual(run(atGeneralRate(tooMuchMaterial)), []);
    const creditNote = {
      ...halfMaterials({ "construction-cost": "materials" }),
      type: "credit-note",
    };
    assert.deepEqual(run(creditNote), []);
    const debitNote = {
      ...halfMaterials({ "construction-cost": "materials" }),
      type: "debit-note",
    };
    assert.deepEqual(run(debitNote), []);
  });
});
