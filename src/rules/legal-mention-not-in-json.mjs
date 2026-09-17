// @ts-check
import { hasReverseCharge, linesWhere } from "../claims.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-MENTION-01",
  id: "legal-mention-not-in-json",
  sources: [SOURCES.reverseChargeMention],
};

const MENTION = "inversion del sujeto pasivo";

/**
 * Lowercase, without accents and with single spaces, so "Inversión del\nSujeto Pasivo" matches
 * however its accents are encoded.
 * @param {string} text
 * @returns {string}
 */
function plain(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").toLowerCase();
}

/**
 * @param {InvoiceView} invoice
 * @returns {boolean} whether a note carries the reverse-charge mention
 */
function carriesMention(invoice) {
  return (invoice.notes ?? []).some((note) => plain(note.text).includes(MENTION));
}

/**
 * RD 1619/2012 art. 6.1.m asks for the mention on the invoice. GOBL does not add legal notes when
 * it builds a document, and neither gobl.verifactu nor gobl.html write this one (their sources
 * were read on 16 Sep 2026), so the rule reminds rather than accuses.
 * @param {InvoiceView} invoice
 * @returns {Finding[]}
 */
function run(invoice) {
  if (linesWhere(invoice, hasReverseCharge).length === 0 || carriesMention(invoice)) {
    return [];
  }
  const message =
    'The invoice uses reverse charge, but no note says "inversión del sujeto pasivo". GOBL does not add it when it builds the document, so check that whatever prints the invoice does.';
  return [makeFinding(INFO, "unknown", ["$.notes"], message)];
}

/** @type {import("../findings.mjs").Rule} */
export const legalMentionNotInJson = { ...INFO, needsFacts: true, run };
