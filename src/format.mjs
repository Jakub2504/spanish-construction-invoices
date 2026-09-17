// @ts-check

/** @typedef {import("./check.mjs").Report} Report */

const INDENT = " ".repeat(11);

/**
 * The report as plain text for a terminal.
 * @param {string} name what was checked, usually a file path
 * @param {Report} report
 * @returns {string}
 */
export function formatReport(name, report) {
  const lines = [name];
  if (report.notice) {
    lines.push(`  ${"note".padEnd(8)} ${report.notice}`);
  }
  for (const finding of report.findings) {
    lines.push(`  ${finding.severity.padEnd(8)} ${finding.code}  ${finding.rule}`);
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
