// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { main } from "../src/cli.mjs";
import { general, line, renovationWith, subcontractInvoice } from "../test-helpers/invoice.mjs";

const INVOICE = "https://gobl.org/draft-0/bill/invoice";
const folder = mkdtempSync(join(tmpdir(), "sci-check-"));
after(() => rmSync(folder, { recursive: true, force: true }));

/**
 * Writes a file into the temporary folder and returns its path.
 * @param {string} name
 * @param {unknown} content an object to write as JSON, or raw text
 * @returns {string}
 */
function write(name, content) {
  const path = join(folder, name);
  writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content));
  return path;
}

/**
 * An invoice with the shape GOBL gives it when it builds one: a schema and totals.
 * @param {object} invoice
 * @returns {object}
 */
function built(invoice) {
  return { $schema: INVOICE, ...invoice, totals: {} };
}

describe("main", () => {
  test("exits 0 and prints the report when there is nothing to warn about", () => {
    const result = main([write("clean.json", built(renovationWith({})))]);
    assert.equal(result.code, 0);
    assert.match(result.out, /no findings/);
  });

  test("exits 1 when there is a warning, and prints JSON on request", () => {
    const path = write("business.json", built(renovationWith({ "customer-kind": "business" })));
    const result = main([path, "--json"]);
    assert.equal(result.code, 1);
    const codes = JSON.parse(result.out).findings.map(
      (/** @type {{ code: string }} */ finding) => finding.code,
    );
    assert.deepEqual(codes, ["SCI-REDUCED-RATE-03"]);
  });

  test("exits 0 when the findings are only unknown, or when there is only the notice", () => {
    const unknownOnly = main([write("unknown-only.json", built(subcontractInvoice()))]);
    const noticeOnly = main([
      write("notice-only.json", built({ lines: [line("100.00", general())] })),
    ]);
    assert.deepEqual([unknownOnly.code, noticeOnly.code], [0, 0]);
    assert.match(unknownOnly.out, /unknown +SCI-MENTION-01/);
    assert.match(noticeOnly.out, /No construction facts declared/);
  });

  test("reads the invoice inside a GOBL envelope", () => {
    const path = write("envelope.json", {
      $schema: "https://gobl.org/draft-0/envelope",
      doc: built({ lines: [line("100.00", general())], discounts: [{}] }),
    });
    assert.equal(main([path]).code, 1);
  });

  test("reads a file that Windows PowerShell saved with a byte order mark", () => {
    // PowerShell 5.1 writes redirected output as UTF-8 with a BOM, or as UTF-16 by default.
    const json = JSON.stringify(built(renovationWith({ "customer-kind": "business" })));
    const text = `${String.fromCharCode(0xfeff)}${json}\r\n`;
    const utf8 = join(folder, "utf8-bom.json");
    writeFileSync(utf8, text);
    const utf16 = join(folder, "utf16.json");
    writeFileSync(utf16, text, "utf16le");
    assert.deepEqual([main([utf8]).code, main([utf16]).code], [1, 1]);
  });

  test("exits 2 with a clear message when it cannot do its job", () => {
    assert.equal(main([]).code, 2);
    assert.match(main([]).err, /Usage: sci-check <invoice\.json> \[--json\]/);
    const clean = write("options.json", built(renovationWith({})));
    assert.match(main([clean, "--jsno"]).err, /Usage: sci-check/);
    assert.match(main([join(folder, "missing.json")]).err, /Could not read/);
    assert.match(main([write("broken.json", "{ nope")]).err, /Could not read/);
    const message = { $schema: "https://gobl.org/draft-0/note/message" };
    assert.match(main([write("message.json", message)]).err, /is not a GOBL invoice/);
    const noItem = main([write("no-item.json", built({ lines: [{ total: "1.00" }] }))]);
    assert.equal(noItem.code, 2);
    assert.match(
      noItem.err,
      /does not look like a built GOBL invoice: \$\.lines\[0\]\.item should be an object/,
    );
  });

  test("exits 2 on an invoice that GOBL has not built, and says so", () => {
    const unbuilt = main([write("unbuilt.json", { $schema: INVOICE, ...renovationWith({}) })]);
    assert.equal(unbuilt.code, 2);
    assert.match(unbuilt.err, /\$\.totals is missing \(build the invoice with GOBL first\)/);
  });

  test("prints the usage on --help and exits 0", () => {
    const result = main(["--help"]);
    assert.equal(result.code, 0);
    assert.match(result.out, /^Usage: sci-check <invoice\.json> \[--json\]/);
  });

  test("the command passes the exit code and the output through", () => {
    const bin = fileURLToPath(new URL("../bin/check.mjs", import.meta.url));
    const path = write("wired.json", built(renovationWith({ "customer-kind": "business" })));
    const result = spawnSync(process.execPath, [bin, path], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /SCI-REDUCED-RATE-03/);
  });
});
