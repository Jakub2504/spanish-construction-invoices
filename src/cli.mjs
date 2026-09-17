// @ts-check
import { readFileSync } from "node:fs";
import { check } from "./check.mjs";
import { loadDefinitions } from "./definitions.mjs";
import { formatReport } from "./format.mjs";
import { shapeProblem } from "./invoice-shape.mjs";

const USAGE = "Usage: sci-check <invoice.json> [--json]";
const HELP = `${USAGE}

Checks a built GOBL invoice, or a GOBL envelope that holds one, and reports what its
construction facts do not support. --json prints the report as JSON.
Exit codes: 0 with no warnings, 1 with a warning, 2 when the file cannot be checked.
`;
const INVOICE_SCHEMA = "https://gobl.org/draft-0/bill/invoice";
const ENVELOPE_SCHEMA = "https://gobl.org/draft-0/envelope";
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/**
 * What the command prints on each stream, and its exit code.
 * @typedef {{ code: number, out: string, err: string }} CommandResult
 */

/**
 * @param {string} message
 * @returns {CommandResult}
 */
function fail(message) {
  return { code: 2, out: "", err: `${message}\n` };
}

/**
 * Reads a text file saved as UTF-8, with or without a byte order mark, or as UTF-16 with one,
 * which is how Windows PowerShell 5.1 saves redirected output unless told otherwise.
 * @param {string} file
 * @returns {string}
 */
function readText(file) {
  const bytes = readFileSync(file);
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  const text = bytes.toString(utf16 ? "utf16le" : "utf8");
  return text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
}

/**
 * Checks one GOBL invoice file. Exit codes: 0 for no warnings, 1 for warnings, 2 when the
 * command cannot do its job.
 * @param {string[]} args
 * @returns {CommandResult}
 */
export function main(args) {
  if (args.includes("--help")) {
    return { code: 0, out: HELP, err: "" };
  }
  const options = args.filter((arg) => arg.startsWith("-"));
  const files = args.filter((arg) => !arg.startsWith("-"));
  if (files.length !== 1 || options.some((option) => option !== "--json")) {
    return fail(USAGE);
  }
  const [file] = files;
  /** @type {any} */
  let parsed;
  try {
    parsed = JSON.parse(readText(file));
  } catch (error) {
    return fail(
      `Could not read ${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const invoice = parsed?.$schema === ENVELOPE_SCHEMA ? parsed.doc : parsed;
  if (invoice?.$schema !== INVOICE_SCHEMA) {
    return fail(`${file} is not a GOBL invoice: its $schema is not ${INVOICE_SCHEMA}`);
  }
  const problem = shapeProblem(invoice);
  if (problem !== null) {
    return fail(`${file} does not look like a built GOBL invoice: ${problem}`);
  }
  const report = check(invoice, loadDefinitions());
  const out = options.includes("--json")
    ? `${JSON.stringify(report, null, 2)}\n`
    : formatReport(file, report);
  const code = report.findings.some((finding) => finding.severity === "warn") ? 1 : 0;
  return { code, out, err: "" };
}
