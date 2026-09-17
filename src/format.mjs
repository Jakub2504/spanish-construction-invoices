// @ts-check

/** @typedef {import("./check.mjs").Report} Report */

/** The labels "note", "warn" and "unknown" are padded to this width. */
const LABEL_WIDTH = 8;
/** Details line up under the text that follows a label. */
const INDENT = " ".repeat(2 + LABEL_WIDTH + 1);

/**
 * The report as plain text for a terminal.
 * @param {string} name what was checked, usually a file path
 * @param {Report} report
 * @returns {string}
 */
export function formatReport(name, report) {
  const lines = [name];
  if (report.notice) {
    lines.push(`  ${"note".padEnd(LABEL_WIDTH)} ${report.notice}`);
  }
  for (const finding of report.findings) {
    lines.push(`  ${finding.severity.padEnd(LABEL_WIDTH)} ${finding.code}  ${finding.rule}`);
    lines.push(`${INDENT}${finding.message}`);
    if (finding.paths.length > 0) {
      lines.push(`${INDENT}at ${finding.paths.join(", ")}`);
    }
    for (const source of finding.sources) {
      lines.push(`${INDENT}${source.title}  ${source.url}`);
    }
  }
  if (report.findings.length === 0) {
    lines.push("  no findings");
  }
  const warnings = report.findings.filter((finding) => finding.severity === "warn").length;
  const unknowns = report.findings.length - warnings;
  lines.push("", `${warnings} ${warnings === 1 ? "warning" : "warnings"}, ${unknowns} unknown`, "");
  return lines.join("\n");
}
