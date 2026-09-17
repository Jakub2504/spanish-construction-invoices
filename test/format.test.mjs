// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { makeFinding } from "../src/findings.mjs";
import { formatReport } from "../src/format.mjs";
import { SOURCES } from "../src/sources.mjs";

const INFO = { code: "SCI-TEST-01", id: "test-rule", sources: [SOURCES.reducedRateRenovation] };

describe("formatReport", () => {
  test("prints each finding with its code, message, paths and sources, then a summary", () => {
    const warning = makeFinding(INFO, "warn", ["$.meta.works-started"], "Something is off.");
    const unknown = makeFinding(INFO, "unknown", [], "Something cannot be checked.");
    assert.equal(
      formatReport("cases/demo/built.json", { notice: null, findings: [warning, unknown] }),
      [
        "cases/demo/built.json",
        "  warn     SCI-TEST-01  test-rule",
        "           Something is off.",
        "           at $.meta.works-started",
        "           Ley 37/1992, art. 91.Uno.2.10º  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
        "  unknown  SCI-TEST-01  test-rule",
        "           Something cannot be checked.",
        "           Ley 37/1992, art. 91.Uno.2.10º  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
        "",
        "1 warning, 1 unknown",
        "",
      ].join("\n"),
    );
  });

  test("shows the notice and says when there is nothing to report", () => {
    assert.equal(
      formatReport("invoice.json", { notice: "No facts.", findings: [] }),
      [
        "invoice.json",
        "  note     No facts.",
        "  no findings",
        "",
        "0 warnings, 0 unknown",
        "",
      ].join("\n"),
    );
  });
});
