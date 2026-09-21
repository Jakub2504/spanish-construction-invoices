// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { describeRejected } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { materialsShare } from "../materials-share.mjs";
import { exceedsPercent, formatPercent } from "../money.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-01",
  id: "reduced-rate-material-share",
  sources: [SOURCES.reducedRateRenovation],
};

const CANNOT_CHECK = {
  "prices-include-tax":
    "The prices include VAT, so the line totals are not the taxable base and the 40% limit cannot be checked.",
  adjustments:
    "The invoice has invoice-level discounts or charges. They cannot be split between labour and materials, so the 40% limit cannot be checked.",
  "unknown-operation":
    "Some lines have a construction-operation that is not valid. They could be part of the construction work, so the 40% limit cannot be checked.",
  unlabelled:
    "Some lines of the operation have no valid construction-cost. Any of them could be materials, so the 40% limit cannot be checked.",
  "unreadable-total":
    "A line of the operation has no readable total, so the 40% limit cannot be checked.",
  "no-base": "The operation's base is zero or negative, so the 40% limit cannot be checked.",
};

/**
 * Condition c) of art. 91.Uno.2.10º: the materials the contractor supplies must not cost more
 * than 40% of the operation's base. A credit or debit note adjusts only part of an operation,
 * so the rule does not run on them.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (invoice.type === "credit-note" || invoice.type === "debit-note") {
    return [];
  }
  if (!claimsRenovationReducedRate(invoice, facts)) {
    return [];
  }
  const share = materialsShare(invoice, facts);
  if (share.status === "unknown") {
    const named = facts.rejected
      .filter((fact) => share.paths.includes(fact.path))
      .map((fact) => ` ${describeRejected(fact)}.`)
      .join("");
    const message =
      share.why === "missing-cost"
        ? `The cost of the materials is ${named ? "missing or not valid" : "not declared"}.${named} Invoiced, they are ${formatPercent(share.invoicedMaterials, share.base)} of the base, but the limit is on what they cost, which can be less.`
        : `${CANNOT_CHECK[share.why]}${named}`;
    return [makeFinding(INFO, "unknown", share.paths, message)];
  }
  if (!exceedsPercent(share.materialsCost, share.base, 40n)) {
    return [];
  }
  const percent = formatPercent(share.materialsCost, share.base);
  const message = `Materials cost ${percent} of the operation's base. The reduced rate for a renovation allows 40% at most.`;
  return [makeFinding(INFO, "warn", share.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateMaterialShare = { ...INFO, needsFacts: true, run };
