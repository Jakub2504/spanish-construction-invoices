// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { legalMentionNotInJson as rule } from "../../src/rules/legal-mention-not-in-json.mjs";
import { DEFINITIONS, general, line, subcontractInvoice } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("legal-mention-not-in-json", () => {
  test("reminds that the mention must be printed when no note carries it", () => {
    assert.deepEqual(run(subcontractInvoice()), [
      {
        code: "SCI-MENTION-01",
        rule: "legal-mention-not-in-json",
        severity: "unknown",
        paths: ["$.notes"],
        message:
          'The invoice uses reverse charge, but no note says "inversión del sujeto pasivo". GOBL does not add it when it builds the document, so check that whatever prints the invoice does.',
        sources: [
          {
            title: "Real Decreto 1619/2012, art. 6.1.m",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a6",
          },
        ],
      },
    ]);
  });

  test("says nothing when any note carries the mention, however it is written", () => {
    const mentions = [
      "Operación con Inversión del Sujeto Pasivo.",
      "Inversion del sujeto pasivo",
      "Inversión del sujeto pasivo", // the accent as a separate mark, as Unicode NFD writes it
      "Inversión del\nsujeto pasivo",
    ];
    for (const text of mentions) {
      const notes = [{ text: "Obra en la calle Mayor, 1." }, { text }];
      assert.deepEqual(run(subcontractInvoice({ notes })), [], text);
    }
  });

  test("does not run without reverse charge", () => {
    assert.deepEqual(run(subcontractInvoice({ lines: [line("100.00", general())] })), []);
  });
});
