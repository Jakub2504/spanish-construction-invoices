// @ts-check
import { documentDiscountWithoutTax } from "./document-discount-without-tax.mjs";
import { legalMentionNotInJson } from "./legal-mention-not-in-json.mjs";
import { reducedRateCustomer } from "./reduced-rate-customer.mjs";
import { reducedRateDwellingAge } from "./reduced-rate-dwelling-age.mjs";
import { reducedRateFactsMissing } from "./reduced-rate-facts-missing.mjs";
import { reducedRateMaterialShare } from "./reduced-rate-material-share.mjs";
import { reverseChargeFactsMissing } from "./reverse-charge-facts-missing.mjs";
import { reverseChargeScope } from "./reverse-charge-scope.mjs";

/** @type {readonly import("../findings.mjs").Rule[]} */
export const RULES = Object.freeze([
  reducedRateMaterialShare,
  reducedRateDwellingAge,
  reducedRateCustomer,
  reducedRateFactsMissing,
  reverseChargeScope,
  reverseChargeFactsMissing,
  legalMentionNotInJson,
  documentDiscountWithoutTax,
]);
