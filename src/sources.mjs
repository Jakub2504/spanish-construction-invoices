// @ts-check

/** @typedef {{ title: string, url: string }} Source */

const VAT_LAW = "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740";
const INVOICING_REGULATION = "https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696";

/**
 * The legal texts findings cite. Each link opens the cited article in the BOE's consolidated
 * text, read on 16 Sep 2026.
 */
export const SOURCES = Object.freeze({
  reducedRateRenovation: Object.freeze({
    title: "Ley 37/1992, art. 91.Uno.2.10º",
    url: `${VAT_LAW}#a91`,
  }),
  reverseChargeConstruction: Object.freeze({
    title: "Ley 37/1992, art. 84.Uno.2º.f",
    url: `${VAT_LAW}#a84`,
  }),
  discountsExcludedFromBase: Object.freeze({
    title: "Ley 37/1992, art. 78.Tres.2º",
    url: `${VAT_LAW}#a78`,
  }),
  reverseChargeMention: Object.freeze({
    title: "Real Decreto 1619/2012, art. 6.1.m",
    url: `${INVOICING_REGULATION}#a6`,
  }),
});
