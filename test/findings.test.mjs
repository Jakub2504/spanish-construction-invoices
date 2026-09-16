// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { makeFinding, sortFindings } from "../src/findings.mjs";
import { SOURCES } from "../src/sources.mjs";

const info = { code: "SCI-TEST-01", id: "test-rule", sources: [SOURCES.reducedRateRenovation] };

describe("makeFinding", () => {
  test("copies the rule's code, id and sources into the finding", () => {
    assert.deepEqual(makeFinding(info, "warn", ["$.meta.works-started"], "Something is off."), {
      code: "SCI-TEST-01",
      rule: "test-rule",
      severity: "warn",
      paths: ["$.meta.works-started"],
      message: "Something is off.",
      sources: [
        {
          title: "Ley 37/1992, art. 91.Uno.2.10º",
          url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
        },
      ],
    });
  });
});

describe("sortFindings", () => {
  test("puts warnings first and orders by code, without touching the input", () => {
    const input = [
      makeFinding({ ...info, code: "SCI-B-01" }, "unknown", [], "b"),
      makeFinding({ ...info, code: "SCI-C-01" }, "warn", [], "c"),
      makeFinding({ ...info, code: "SCI-A-01" }, "unknown", [], "a"),
    ];
    assert.deepEqual(
      sortFindings(input).map((finding) => finding.code),
      ["SCI-C-01", "SCI-A-01", "SCI-B-01"],
    );
    assert.deepEqual(
      input.map((finding) => finding.code),
      ["SCI-B-01", "SCI-C-01", "SCI-A-01"],
    );
  });
});

describe("SOURCES", () => {
  test("each link opens the article its title cites, in the BOE's consolidated text", () => {
    /** @type {Record<string, string>} */
    const boeIds = {
      "Ley 37/1992": "BOE-A-1992-28740",
      "Real Decreto 1619/2012": "BOE-A-2012-14696",
    };
    for (const source of Object.values(SOURCES)) {
      const match = /^(.+), art\. (\d+)\./.exec(source.title);
      assert.ok(match, `no article in "${source.title}"`);
      const [, law, article] = match;
      assert.equal(source.url, `https://www.boe.es/buscar/act.php?id=${boeIds[law]}#a${article}`);
    }
  });
});
