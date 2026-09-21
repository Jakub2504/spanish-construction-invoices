# Spanish Construction Invoices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, run inline in this session. Jakub asked for no subagents (the only exception is the final `requesting-code-review`), no worktrees, work on `main`, and nothing pushed. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the open pack of seven Spanish construction invoices as GOBL documents, and the checker that reports what their declared facts do not support.

**Architecture:** Hand-written GOBL invoices carry the facts of the job in `meta`. The GOBL engine (local CLI, or the public API as fallback) builds them into committed `built.json` files. A pure, dependency-free checker reads a built invoice, validates the facts against `conventions/facts.json`, runs eight rules and returns findings in the shape of GOBL's own faults. Everything except the engine adapter and the case builder is pure and tested offline.

**Tech Stack:** Node.js ES modules (`.mjs`) typed with JSDoc and the generated types of `@invopop/gobl`, checked by TypeScript 7 (`tsc --checkJs`, strict); `node:test`; Biome 2 for lint and format; GOBL CLI from `github.com/invopop/gobl.dev` (core v0.505.0).

**Spec:** `docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md`

## Global Constraints

- Node: `"engines": { "node": ">=22" }`. `npm run verify` runs the tests on Node 22 and Node 24 through `npx -y -p node@<version>`, so the Node installed on the machine (24.19 since 16 Sep 2026) does not change the result.
- No runtime dependencies. Dev dependencies pinned exactly: `@biomejs/biome@2.5.14`, `typescript@7.0.2`, `@invopop/gobl@0.505.1`; plus `@types/node@22`.
- Every `.mjs` starts with `// @ts-check`; types come from JSDoc; `npm run typecheck` must pass in strict mode.
- TypeScript sees ES2022 and Node types only (`"lib": ["es2022"]`), not browser types. Verified: `fetch` and `process` stay typed and `document` is rejected.
- Money never touches floating point: amounts go through `src/money.mjs` as `BigInt` units. "Does not exceed 40%" means exactly 40.00% is allowed.
- A finding is `{ code, rule, severity, paths, message, sources }`. `severity` is `"warn"` or `"unknown"`. Codes start with `SCI-`. Paths are relative to the invoice, for example `$.lines[1].item.meta.materials-cost`.
- Fact keys and values are exactly the ones in the spec tables; `construction-operation` defaults to `main`.
- The checker never throws on a document with the shape of a built GOBL invoice, never rewrites one, and never assumes a missing fact. The command checks that shape first and exits with 2 when a document lacks it (decided in Task 11).
- CLI exit codes: `0` for no findings or only `unknown`; `1` for any `warn`; `2` for a usage or read error. (Exit code 2 is added by this plan: the spec does not cover bad input to the CLI.)
- VAT rate keys in case files: `general` (21%) and `reduced` (10%). GOBL turns `standard` into `general` (verified), so the canonical key is used.
- Every case invoice has a fixed `uuid`. With fixed UUIDs, `build` and `correct` are deterministic (verified on 16 Sep 2026).
- Sample tax IDs only, all taken from GOBL's own examples and tests: `B98602642` (supplier), `A58818501` (business customer), `54387763P` (private customer). Company names are invented.
- `gobl correct` gives the corrected document today's date and no uuid or code. On 16 Sep 2026 it was noted to drop invoice-level `meta`; on 17 Sep 2026 the CLI (core v0.505.0) and the API (core v0.507.0) both kept it, for a bare built invoice corrected with `{"type":"credit-note"}`. Correction cases fix the date, uuid, code and `meta` through `correction.json`, so they do not depend on either behaviour.
- Generated JSON is `JSON.stringify(value, null, 2) + "\n"`. Biome ignores `built.json` and `cases/manifest.json`.
- Line endings are LF (`.gitattributes`).
- Code, comments, messages and README are in English; the README in plain B2 English, passed through the `humanizer` skill.
- On this machine, create and edit files with the file tools, not Bash heredocs: heredocs have dropped backslashes, and the regexes in this plan contain them. Every tool call also turns a `\u` escape followed by four hex digits into the character itself (checked on 17 Sep 2026: a byte order mark ended up invisible inside a regex), while `\n`, `\.` and the rest arrive intact. Write such characters as `String.fromCharCode(...)`.
- Commits are local, on `main`, never pushed. Every commit message ends with `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`.
- Test counts: `npm test` on Node 24 prints the summary as `ℹ tests N`; the Node 22 run inside `verify` prints `# tests N`. The expected counts in this plan apply to both.
- Every legal source links to the article it cites, not to the top of the law: `https://www.boe.es/buscar/act.php?id=<BOE id>#a<article>`, for example `#a91` for "Ley 37/1992, art. 91.Uno.2.10º". Asked by Jakub on 16 Sep 2026, so that a reader lands on the article the finding applies. Each anchor was checked to open "Artículo N." in the BOE page. The code blocks of Tasks 2, 3 and 5 still show the old links: the change came after they were committed.
- `customer-kind` also takes `community-of-owners`, added on 17 Sep 2026 in Task 7. The second paragraph of art. 91.Uno.2.10º a) gives the reduced rate for a renovation to a community of owners too, with no condition on the use of the dwelling, and the spec had missed it. The code blocks of Task 3 still show two values.

## File map

| Path | Responsibility |
|---|---|
| `package.json`, `package-lock.json` | Scripts, engines, pinned dev dependencies, `private: true` so it cannot be published by accident |
| `.gitattributes`, `.gitignore` | LF endings; ignore `node_modules/` |
| `biome.json` | Lint and format configuration |
| `jsconfig.json` | Strict `checkJs` configuration for `tsc` |
| `LICENSE` | Apache-2.0, fetched from apache.org |
| `README.md` | What it is, why, the cases, how to run it, its limits, AI use |
| `conventions/facts.json` | The nine fact definitions, shaped like GOBL's `cbc.Definition` |
| `src/money.mjs` | Exact decimals: parse, add, compare with a percentage, format |
| `src/sources.mjs` | The four legal sources cited by findings |
| `src/findings.mjs` | `Finding` and `Rule` types, `makeFinding`, `sortFindings` |
| `src/definitions.mjs` | Load `facts.json`, validate a value, describe the allowed values |
| `src/facts.mjs` | Read the declared facts, and list the missing ones and the ones with a flagged value (`flagFacts`, added at checkpoint 2) |
| `src/materials-share.mjs` | Compute the materials share of the construction operation (split from `facts.mjs` at checkpoint 1) |
| `src/claims.mjs` | What an invoice claims: reduced VAT, reverse charge, taxed lines |
| `src/rules/*.mjs` | The eight rules, one per file |
| `src/rules/index.mjs` | The ordered list of rules |
| `src/check.mjs` | Run the rules and return `{ notice, findings }` |
| `src/format.mjs` | The human-readable report |
| `src/engine.mjs` | GOBL CLI or public API adapter |
| `src/cases.mjs` | Build one case folder with an engine |
| `src/cli.mjs` | The command logic: read the file, check it, choose the exit code |
| `src/invoice-shape.mjs` | Say where a document stops having the shape of a built GOBL invoice, so the command can turn it away (added in Task 11) |
| `bin/check.mjs` | The `sci-check` command, a thin wrapper around `src/cli.mjs` |
| `scripts/build-cases.mjs` | Regenerate every `built.json` and `cases/manifest.json` |
| `cases/<case>/` | `invoice.json`, optional `correction.json`, `built.json`, `findings.json`, `notes.md` |
| `test/**/*.test.mjs` | Tests, found by `node --test` with no arguments |
| `test-helpers/invoice.mjs` | Builders for small in-memory invoices, outside `test/` so Node does not run it as a test file |

## Quality checkpoints

After Tasks 4, 10 and 14, before starting the next task:

1. `npm run verify` passes.
2. Review everything written since the previous checkpoint: one responsibility per file and files under about 150 lines; no logic duplicated across rules; names that match the spec; no dead code, unused exports or commented-out code; tests that read as documentation of the behaviour.
3. Run the `simplify` skill over the changes since the previous checkpoint, inline (no subagents). Apply what makes the code clearer, keeping every gate green.
4. If anything changed, commit it as `refactor: cleanups at checkpoint N`.

If a checkpoint shows a design problem, stop and fix it, updating the spec if needed, before the next task.

---

### Task 1: Project scaffold, quality gates and exact money

> **Changed while executing (16 Sep 2026).** `formatPercent` rounds up instead of half up: with half up, 4000.01 of 10000.00 exceeds 40% but printed "40.00%", so the Task 5 warning would have contradicted itself. `biome.json` uses `"preset": "recommended"`: Biome 2.5.14 deprecates `"recommended": true`, and its own `biome migrate` rewrites it to `"preset": "none"`, which turns the rules off (checked with a `debugger;` probe). The code below is what was committed.

**Files:**
- Create: `package.json`, `.gitattributes`, `.gitignore`, `biome.json`, `jsconfig.json`
- Create: `src/money.mjs`
- Test: `test/money.test.mjs`

**Interfaces:**
- Produces, in `src/money.mjs`:
  - `/** @typedef {{ units: bigint, scale: number }} Decimal */`
  - `parseDecimal(text: unknown): Decimal | null`
  - `sumDecimals(values: Decimal[]): Decimal`
  - `exceedsPercent(part: Decimal, whole: Decimal, percent: bigint): boolean` (`whole` must be positive)
  - `formatPercent(part: Decimal, whole: Decimal): string`, rounded up to two decimals, for example `"46.00%"`
- Produces npm scripts `test`, `test:node22`, `test:node24`, `typecheck`, `lint`, `format`, `verify`. Task 11 adds `check` and `bin`; Task 13 adds `build:cases`.

- [x] **Step 1: Create `package.json`**

```json
{
  "name": "spanish-construction-invoices",
  "version": "0.1.0",
  "description": "Spanish construction invoices as GOBL documents, and a checker for the facts behind their VAT treatment.",
  "license": "Apache-2.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "test": "node --test",
    "test:node22": "npx -y -p node@22 node --test",
    "test:node24": "npx -y -p node@24 node --test",
    "typecheck": "tsc -p jsconfig.json",
    "lint": "biome check .",
    "format": "biome check --write .",
    "verify": "npm run lint && npm run typecheck && npm run test:node22 && npm run test:node24"
  }
}
```

- [x] **Step 2: Install the dev dependencies**

Run:
```bash
npm install --save-dev --save-exact @biomejs/biome@2.5.14 typescript@7.0.2 @invopop/gobl@0.505.1
npm install --save-dev @types/node@22
```
Expected: `package-lock.json` created, `devDependencies` added to `package.json`, no errors.

- [x] **Step 3: Create `.gitattributes` and `.gitignore`**

`.gitattributes`:
```
* text=auto eol=lf
```

`.gitignore`:
```
node_modules/
```

- [x] **Step 4: Create `biome.json`**

```json
{
  "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "includes": ["**", "!**/built.json", "!cases/manifest.json"] },
  "formatter": { "indentStyle": "space", "indentWidth": 2, "lineWidth": 100 },
  "linter": { "enabled": true, "rules": { "preset": "recommended" } }
}
```

- [x] **Step 5: Create `jsconfig.json`**

```json
{
  "compilerOptions": {
    "checkJs": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "target": "es2022",
    "lib": ["es2022"],
    "types": ["node"]
  },
  "include": [
    "src/**/*.mjs",
    "bin/**/*.mjs",
    "scripts/**/*.mjs",
    "test/**/*.mjs",
    "test-helpers/**/*.mjs"
  ]
}
```

- [x] **Step 6: Write the failing test `test/money.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { exceedsPercent, formatPercent, parseDecimal, sumDecimals } from "../src/money.mjs";

/**
 * @param {string} text
 * @returns {import("../src/money.mjs").Decimal}
 */
function dec(text) {
  const value = parseDecimal(text);
  assert.ok(value, `not a decimal: ${text}`);
  return value;
}

describe("parseDecimal", () => {
  test("reads an amount as exact units and scale", () => {
    assert.deepEqual(parseDecimal("4050.00"), { units: 405000n, scale: 2 });
    assert.deepEqual(parseDecimal("10"), { units: 10n, scale: 0 });
    assert.deepEqual(parseDecimal("-12.5"), { units: -125n, scale: 1 });
  });

  test("returns null for anything that is not a plain decimal", () => {
    for (const text of ["", "1,5", "1.", ".5", "1e3", "12 EUR", "abc"]) {
      assert.equal(parseDecimal(text), null, text);
    }
    assert.equal(parseDecimal(12.5), null);
    assert.equal(parseDecimal(undefined), null);
  });
});

describe("sumDecimals", () => {
  test("adds values with different scales without rounding", () => {
    assert.deepEqual(sumDecimals([dec("0.1"), dec("0.20"), dec("3")]), { units: 330n, scale: 2 });
  });

  test("the sum of nothing is zero", () => {
    assert.deepEqual(sumDecimals([]), { units: 0n, scale: 0 });
  });
});

describe("exceedsPercent", () => {
  test("exactly 40% does not exceed 40%", () => {
    assert.equal(exceedsPercent(dec("4000.00"), dec("10000.00"), 40n), false);
  });

  test("one cent more does", () => {
    assert.equal(exceedsPercent(dec("4000.01"), dec("10000.00"), 40n), true);
  });

  test("compares values written with different scales", () => {
    assert.equal(exceedsPercent(dec("4000"), dec("10000.000"), 40n), false);
    assert.equal(exceedsPercent(dec("4600"), dec("10000.000"), 40n), true);
  });
});

describe("formatPercent", () => {
  test("shows two decimals, rounded up so a share over a limit never shows as the limit", () => {
    assert.equal(formatPercent(dec("4000.01"), dec("10000.00")), "40.01%");
    assert.equal(formatPercent(dec("4600.00"), dec("10000.00")), "46.00%");
    assert.equal(formatPercent(dec("1"), dec("3")), "33.34%");
    assert.equal(formatPercent(dec("2"), dec("3")), "66.67%");
    assert.equal(formatPercent(dec("0"), dec("500.00")), "0.00%");
  });
});
```

- [x] **Step 7: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/money.mjs`.

- [x] **Step 8: Implement `src/money.mjs`**

```js
// @ts-check

/**
 * An exact decimal: `units` times ten to the power of minus `scale`.
 * @typedef {{ units: bigint, scale: number }} Decimal
 */

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/**
 * Reads a decimal written as text, such as "4050.00", without floating point.
 * @param {unknown} text
 * @returns {Decimal | null} null when the text is not a plain decimal
 */
export function parseDecimal(text) {
  if (typeof text !== "string") {
    return null;
  }
  const match = DECIMAL.exec(text);
  if (!match) {
    return null;
  }
  const [, sign, whole, fraction = ""] = match;
  return { units: BigInt(`${sign}${whole}${fraction}`), scale: fraction.length };
}

/**
 * @param {Decimal} value
 * @param {number} scale not smaller than `value.scale`
 * @returns {bigint}
 */
function unitsAt(value, scale) {
  return value.units * 10n ** BigInt(scale - value.scale);
}

/**
 * Adds decimals exactly. The result keeps the largest scale.
 * @param {Decimal[]} values
 * @returns {Decimal}
 */
export function sumDecimals(values) {
  const scale = Math.max(0, ...values.map((value) => value.scale));
  let units = 0n;
  for (const value of values) {
    units += unitsAt(value, scale);
  }
  return { units, scale };
}

/**
 * Whether `part` is more than `percent` per cent of `whole`. `whole` must be positive.
 * @param {Decimal} part
 * @param {Decimal} whole
 * @param {bigint} percent
 * @returns {boolean}
 */
export function exceedsPercent(part, whole, percent) {
  const scale = Math.max(part.scale, whole.scale);
  return unitsAt(part, scale) * 100n > unitsAt(whole, scale) * percent;
}

/**
 * `part` as a percentage of `whole`, with two decimals rounded up, so a share
 * just over a limit such as 40% never shows as "40.00%".
 * `part` must not be negative and `whole` must be positive.
 * @param {Decimal} part
 * @param {Decimal} whole
 * @returns {string} for example "46.00%"
 */
export function formatPercent(part, whole) {
  const scale = Math.max(part.scale, whole.scale);
  const partUnits = unitsAt(part, scale);
  const wholeUnits = unitsAt(whole, scale);
  const basisPoints = (partUnits * 10000n + wholeUnits - 1n) / wholeUnits;
  const hundredths = String(basisPoints % 100n).padStart(2, "0");
  return `${basisPoints / 100n}.${hundredths}%`;
}
```

- [x] **Step 9: Run the test and watch it pass**

Run: `npm test`
Expected: PASS, `# tests 8`, `# fail 0`.

- [x] **Step 10: Run every gate**

Run, in order:
```bash
npm run format
npm run lint
npm run typecheck
npm run verify
```
Expected:
- `format` rewrites formatting if needed and reports no errors.
- `lint` reports `Checked N files` with no errors, where N is under 10. A larger N means `node_modules` is being scanned: fix `biome.json` before going on.
- `typecheck` prints nothing and exits 0.
- `verify` ends with the Node 24 run showing `pass 8` and `fail 0`.

- [x] **Step 11: Commit**

```bash
git add .gitattributes .gitignore biome.json jsconfig.json package.json package-lock.json src/money.mjs test/money.test.mjs
git commit -m "feat: scaffold the project and add exact money helpers" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

### Task 2: Legal sources and findings

**Files:**
- Create: `src/sources.mjs`, `src/findings.mjs`
- Test: `test/findings.test.mjs`

**Interfaces:**
- Produces, in `src/sources.mjs`:
  - `/** @typedef {{ title: string, url: string }} Source */`
  - `SOURCES`, frozen, with `reducedRateRenovation`, `reverseChargeConstruction`, `discountsExcludedFromBase`, `reverseChargeMention`
- Produces, in `src/findings.mjs`:
  - `/** @typedef {"warn" | "unknown"} Severity */`
  - `Finding`: `{ code: string, rule: string, severity: Severity, paths: string[], message: string, sources: readonly Source[] }`
  - `RuleInfo`: `{ code: string, id: string, sources: readonly Source[] }`
  - `makeFinding(rule: RuleInfo, severity: Severity, paths: string[], message: string): Finding`
  - `sortFindings(findings: Finding[]): Finding[]` (warnings first, then by code; returns a new array)

- [x] **Step 1: Write the failing test `test/findings.test.mjs`**

```js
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
          url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740",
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
  test("every source is a consolidated text in the BOE", () => {
    for (const source of Object.values(SOURCES)) {
      assert.match(source.url, /^https:\/\/www\.boe\.es\/buscar\/act\.php\?id=BOE-A-/);
    }
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/findings.mjs`.

- [x] **Step 3: Implement `src/sources.mjs`**

```js
// @ts-check

/** @typedef {{ title: string, url: string }} Source */

const VAT_LAW = "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740";
const INVOICING_REGULATION = "https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696";

/** The legal texts findings cite. Each was read in its consolidated version on 16 Sep 2026. */
export const SOURCES = Object.freeze({
  reducedRateRenovation: Object.freeze({ title: "Ley 37/1992, art. 91.Uno.2.10º", url: VAT_LAW }),
  reverseChargeConstruction: Object.freeze({ title: "Ley 37/1992, art. 84.Uno.2º.f", url: VAT_LAW }),
  discountsExcludedFromBase: Object.freeze({ title: "Ley 37/1992, art. 78.Tres.2º", url: VAT_LAW }),
  reverseChargeMention: Object.freeze({
    title: "Real Decreto 1619/2012, art. 6.1.m",
    url: INVOICING_REGULATION,
  }),
});
```

- [x] **Step 4: Implement `src/findings.mjs`**

```js
// @ts-check

/**
 * @typedef {import("./sources.mjs").Source} Source
 * @typedef {"warn" | "unknown"} Severity
 */

/**
 * What the checker reports. `code`, `paths` and `message` match GOBL's own validation faults.
 * @typedef {object} Finding
 * @property {string} code stable code, for example "SCI-REDUCED-RATE-01"
 * @property {string} rule the rule's id, for example "reduced-rate-material-share"
 * @property {Severity} severity
 * @property {string[]} paths JSON paths inside the invoice
 * @property {string} message one or two plain sentences
 * @property {readonly Source[]} sources
 */

/**
 * @typedef {object} RuleInfo
 * @property {string} code
 * @property {string} id
 * @property {readonly Source[]} sources
 */

/**
 * @param {RuleInfo} rule
 * @param {Severity} severity
 * @param {string[]} paths
 * @param {string} message
 * @returns {Finding}
 */
export function makeFinding(rule, severity, paths, message) {
  return { code: rule.code, rule: rule.id, severity, paths, message, sources: rule.sources };
}

/** @type {Record<Severity, number>} */
const SEVERITY_ORDER = { warn: 0, unknown: 1 };

/**
 * Warnings first, then unknowns, each group ordered by code. Returns a new array.
 * @param {Finding[]} findings
 * @returns {Finding[]}
 */
export function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const bySeverity = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (bySeverity !== 0) {
      return bySeverity;
    }
    if (a.code === b.code) {
      return 0;
    }
    return a.code < b.code ? -1 : 1;
  });
}
```

- [x] **Step 5: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 11`, `# fail 0`.

- [x] **Step 6: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors from any of them.

- [x] **Step 7: Commit**

```bash
git add src/sources.mjs src/findings.mjs test/findings.test.mjs
git commit -m "feat: add legal sources and the finding format" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 3: Fact definitions

**Files:**
- Create: `conventions/facts.json`, `src/definitions.mjs`
- Test: `test/definitions.test.mjs`

**Interfaces:**
- Produces, in `src/definitions.mjs`:
  - `/** @typedef {{ en: string, es: string }} I18n */`
  - `Definition`: `{ key: string, level: "invoice" | "item", format: "code" | "date" | "decimal" | "key", name: I18n, desc: I18n, values?: { code: string, name: I18n }[], sources: { title: I18n, url: string }[] }`
  - `loadDefinitions(): Definition[]`
  - `isAllowed(definition: Definition, value: unknown): boolean`
  - `describeAllowed(definition: Definition): string`

- [x] **Step 1: Write the failing test `test/definitions.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeAllowed, isAllowed, loadDefinitions } from "../src/definitions.mjs";

const definitions = loadDefinitions();

/**
 * @param {string} key
 * @returns {import("../src/definitions.mjs").Definition}
 */
function definition(key) {
  const found = definitions.find((candidate) => candidate.key === key);
  assert.ok(found, `no definition for ${key}`);
  return found;
}

describe("loadDefinitions", () => {
  test("declares the nine facts of the spec, each at its level", () => {
    assert.deepEqual(
      definitions.map((d) => `${d.level}:${d.key}`),
      [
        "invoice:construction-work",
        "invoice:customer-kind",
        "invoice:customer-role",
        "invoice:dwelling-use",
        "invoice:dwelling-finished",
        "invoice:works-started",
        "item:construction-cost",
        "item:materials-cost",
        "item:construction-operation",
      ],
    );
  });

  test("names and describes every fact in English and Spanish", () => {
    for (const d of definitions) {
      for (const text of [d.name.en, d.name.es, d.desc.en, d.desc.es]) {
        assert.ok(text.length > 0, d.key);
      }
    }
  });

  test("points every legal source at a consolidated text in the BOE", () => {
    for (const d of definitions) {
      for (const source of d.sources) {
        assert.match(source.url, /^https:\/\/www\.boe\.es\/buscar\/act\.php\?id=BOE-A-/);
      }
    }
  });
});

describe("isAllowed", () => {
  test("a code must be one of the listed values", () => {
    assert.equal(isAllowed(definition("construction-work"), "renovation"), true);
    assert.equal(isAllowed(definition("construction-work"), "reforma"), false);
  });

  test("a date must be a real calendar date written as YYYY-MM-DD", () => {
    assert.equal(isAllowed(definition("works-started"), "2026-06-01"), true);
    assert.equal(isAllowed(definition("works-started"), "2024-02-29"), true);
    assert.equal(isAllowed(definition("works-started"), "2026-02-29"), false);
    assert.equal(isAllowed(definition("works-started"), "01/06/2026"), false);
  });

  test("an amount must be zero or more, with two decimals at most", () => {
    assert.equal(isAllowed(definition("materials-cost"), "3200.00"), true);
    assert.equal(isAllowed(definition("materials-cost"), "3200"), true);
    assert.equal(isAllowed(definition("materials-cost"), "3200.001"), false);
    assert.equal(isAllowed(definition("materials-cost"), "-5.00"), false);
  });

  test("an operation id follows GOBL's key pattern", () => {
    assert.equal(isAllowed(definition("construction-operation"), "appliance-sale"), true);
    assert.equal(isAllowed(definition("construction-operation"), "Appliance sale"), false);
  });

  test("a value that is not text is never allowed", () => {
    assert.equal(isAllowed(definition("materials-cost"), 3200), false);
    assert.equal(isAllowed(definition("construction-work"), undefined), false);
  });
});

describe("describeAllowed", () => {
  test("lists codes in plain English", () => {
    assert.equal(describeAllowed(definition("customer-kind")), "private-individual or business");
    assert.equal(
      describeAllowed(definition("construction-work")),
      "renovation, rehabilitation, construction, urbanization or other",
    );
  });

  test("describes dates, amounts and keys", () => {
    assert.equal(describeAllowed(definition("works-started")), "a date written as YYYY-MM-DD");
    assert.equal(describeAllowed(definition("materials-cost")), "an amount such as 3200.00");
    assert.equal(
      describeAllowed(definition("construction-operation")),
      "a lowercase key such as main",
    );
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/definitions.mjs`.

- [x] **Step 3: Create `conventions/facts.json`**

```json
[
  {
    "key": "construction-work",
    "level": "invoice",
    "format": "code",
    "name": { "en": "Construction work", "es": "Tipo de obra" },
    "desc": {
      "en": "The kind of work the invoice charges for. The law uses a different word for each kind.",
      "es": "El tipo de obra que se factura. La ley usa una palabra distinta para cada tipo."
    },
    "values": [
      {
        "code": "renovation",
        "name": { "en": "Renovation or repair of a dwelling", "es": "Renovación o reparación de una vivienda" }
      },
      {
        "code": "rehabilitation",
        "name": { "en": "Rehabilitation of a building", "es": "Rehabilitación de una edificación" }
      },
      {
        "code": "construction",
        "name": { "en": "Construction of a building", "es": "Construcción de una edificación" }
      },
      {
        "code": "urbanization",
        "name": { "en": "Urbanisation of land", "es": "Urbanización de terrenos" }
      },
      { "code": "other", "name": { "en": "Any other work", "es": "Cualquier otra obra" } }
    ],
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      },
      {
        "title": { "en": "Ley 37/1992, art. 84.Uno.2º.f", "es": "Ley 37/1992, art. 84.Uno.2º.f" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "customer-kind",
    "level": "invoice",
    "format": "code",
    "name": { "en": "Customer kind", "es": "Tipo de cliente" },
    "desc": {
      "en": "Whether the customer is an individual not acting as a business, or a business.",
      "es": "Si el cliente es una persona física que no actúa como empresario, o un empresario."
    },
    "values": [
      {
        "code": "private-individual",
        "name": {
          "en": "Individual not acting as a business",
          "es": "Persona física que no actúa como empresario o profesional"
        }
      },
      {
        "code": "business",
        "name": { "en": "Business or professional", "es": "Empresario o profesional" }
      }
    ],
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      },
      {
        "title": { "en": "Ley 37/1992, art. 84.Uno.2º.f", "es": "Ley 37/1992, art. 84.Uno.2º.f" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "customer-role",
    "level": "invoice",
    "format": "code",
    "name": { "en": "Customer role", "es": "Papel del cliente" },
    "desc": {
      "en": "Where the customer sits in the chain of the construction job.",
      "es": "Qué lugar ocupa el cliente en la cadena de la obra."
    },
    "values": [
      { "code": "developer", "name": { "en": "Developer", "es": "Promotor" } },
      {
        "code": "main-contractor",
        "name": { "en": "Main contractor", "es": "Contratista principal" }
      },
      { "code": "subcontractor", "name": { "en": "Subcontractor", "es": "Subcontratista" } },
      { "code": "other", "name": { "en": "Anyone else", "es": "Cualquier otro" } }
    ],
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 84.Uno.2º.f", "es": "Ley 37/1992, art. 84.Uno.2º.f" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "dwelling-use",
    "level": "invoice",
    "format": "code",
    "name": { "en": "Dwelling use", "es": "Uso de la vivienda" },
    "desc": {
      "en": "Whether the customer uses the dwelling privately.",
      "es": "Si el cliente usa la vivienda para su uso particular."
    },
    "values": [
      { "code": "private", "name": { "en": "Private use", "es": "Uso particular" } },
      { "code": "other", "name": { "en": "Any other use", "es": "Cualquier otro uso" } }
    ],
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "dwelling-finished",
    "level": "invoice",
    "format": "date",
    "name": { "en": "Dwelling finished", "es": "Fin de la construcción o rehabilitación" },
    "desc": {
      "en": "When the construction or rehabilitation of the dwelling finished.",
      "es": "Cuándo concluyó la construcción o rehabilitación de la vivienda."
    },
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "works-started",
    "level": "invoice",
    "format": "date",
    "name": { "en": "Works started", "es": "Inicio de las obras" },
    "desc": {
      "en": "When the works charged on the invoice started.",
      "es": "Cuándo empezaron las obras que se facturan."
    },
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "construction-cost",
    "level": "item",
    "format": "code",
    "name": { "en": "Construction cost", "es": "Partida de la obra" },
    "desc": {
      "en": "Whether the line charges for labour, materials or something else.",
      "es": "Si la línea factura mano de obra, materiales u otra cosa."
    },
    "values": [
      { "code": "labour", "name": { "en": "Labour", "es": "Mano de obra" } },
      { "code": "materials", "name": { "en": "Materials", "es": "Materiales" } },
      { "code": "other", "name": { "en": "Anything else", "es": "Cualquier otra cosa" } }
    ],
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "materials-cost",
    "level": "item",
    "format": "decimal",
    "name": { "en": "Materials cost", "es": "Coste de los materiales" },
    "desc": {
      "en": "What the materials on a materials line cost the contractor. It can be less than the price invoiced.",
      "es": "Lo que le cuestan al contratista los materiales de la línea. Puede ser menos de lo que se factura."
    },
    "sources": [
      {
        "title": { "en": "Ley 37/1992, art. 91.Uno.2.10º", "es": "Ley 37/1992, art. 91.Uno.2.10º" },
        "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740"
      }
    ]
  },
  {
    "key": "construction-operation",
    "level": "item",
    "format": "key",
    "name": { "en": "Construction operation", "es": "Operación de obra" },
    "desc": {
      "en": "The operation the line belongs to. Lines belong to main unless they say otherwise, and lines in any other operation are left out of the checks.",
      "es": "La operación a la que pertenece la línea. Las líneas son de main salvo que digan otra cosa, y las de cualquier otra operación quedan fuera de las comprobaciones."
    },
    "sources": []
  }
]
```

- [x] **Step 4: Implement `src/definitions.mjs`**

```js
// @ts-check
import { readFileSync } from "node:fs";

/**
 * @typedef {{ en: string, es: string }} I18n
 * @typedef {{ code: string, name: I18n }} DefinitionValue
 * @typedef {{ title: I18n, url: string }} DefinitionSource
 */

/**
 * A fact this repository reads from `meta`. It has the shape of a GOBL `cbc.Definition`,
 * plus the level it lives at and the format of its value.
 * @typedef {object} Definition
 * @property {string} key
 * @property {"invoice" | "item"} level
 * @property {"code" | "date" | "decimal" | "key"} format
 * @property {I18n} name
 * @property {I18n} desc
 * @property {DefinitionValue[]} [values]
 * @property {DefinitionSource[]} sources
 */

const KEY = /^(?:[a-z]|[a-z0-9][a-z0-9-+]*[a-z0-9])$/;
const AMOUNT = /^\d+(?:\.\d{1,2})?$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The fact definitions shipped in `conventions/facts.json`.
 * @returns {Definition[]}
 */
export function loadDefinitions() {
  return JSON.parse(readFileSync(new URL("../conventions/facts.json", import.meta.url), "utf8"));
}

/**
 * @param {string} text
 * @returns {boolean}
 */
function isCalendarDate(text) {
  const match = DATE.exec(text);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Whether `value` is a valid value for `definition`.
 * @param {Definition} definition
 * @param {unknown} value
 * @returns {boolean}
 */
export function isAllowed(definition, value) {
  if (typeof value !== "string") {
    return false;
  }
  switch (definition.format) {
    case "code":
      return (definition.values ?? []).some((allowed) => allowed.code === value);
    case "date":
      return isCalendarDate(value);
    case "decimal":
      return AMOUNT.test(value);
    case "key":
      return KEY.test(value);
    default:
      return false;
  }
}

/**
 * The allowed values in words, for messages.
 * @param {Definition} definition
 * @returns {string}
 */
export function describeAllowed(definition) {
  switch (definition.format) {
    case "code": {
      const codes = (definition.values ?? []).map((value) => value.code);
      if (codes.length < 2) {
        return codes.join("");
      }
      return `${codes.slice(0, -1).join(", ")} or ${codes.at(-1)}`;
    }
    case "date":
      return "a date written as YYYY-MM-DD";
    case "decimal":
      return "an amount such as 3200.00";
    default:
      return "a lowercase key such as main";
  }
}
```

- [x] **Step 5: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 21`, `# fail 0`.

- [x] **Step 6: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors. `format` may rewrap `conventions/facts.json`; that is fine.

- [x] **Step 7: Commit**

```bash
git add conventions/facts.json src/definitions.mjs test/definitions.test.mjs
git commit -m "feat: declare the construction facts and validate their values" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 4: Reading the facts and the claims of an invoice

> **Changed at checkpoint 1 (16 Sep 2026).** `materialsShare` and the `Share` types moved from `src/facts.mjs` (207 lines, two jobs) to `src/materials-share.mjs`, and their tests to `test/materials-share.test.mjs`; import `materialsShare` from there. Also simplified, with the same behaviour and tests: `readFacts` passes `materials-cost` straight to `parseDecimal`, `materialsShare` narrows the costs with `every` instead of a `flatMap` guard, and `claimsRenovationReducedRate` reuses `linesWhere`. The code below is the version before the checkpoint.

**Files:**
- Create: `src/facts.mjs`, `src/claims.mjs`, `test-helpers/invoice.mjs`
- Test: `test/facts.test.mjs`, `test/claims.test.mjs`

**Interfaces:**
- Consumes: `isAllowed`, `describeAllowed`, `Definition` (Task 3); `parseDecimal`, `sumDecimals`, `Decimal` (Task 1).
- Produces, in `src/facts.mjs`:
  - `LineView`: `{ item: { meta?: Record<string, string> }, taxes?: tax.Combo[], total?: string }`
  - `InvoiceView`: `{ type?: string, meta?: Record<string, string>, lines?: LineView[], discounts?: { taxes?: unknown[] }[], charges?: unknown[], notes?: { text: string }[] }`. A full `bill.Invoice` fits it; rules only read through this view.
  - `RejectedFact`: `{ key: string, path: string, value: string, definition: Definition }`
  - `LineFacts`: `{ index: number, operation: string, cost: string | undefined, materialsCost: Decimal | undefined }`
  - `Facts`: `{ declared: boolean, values: Map<string, string>, rejected: RejectedFact[], lines: LineFacts[] }`
  - `readFacts(invoice: InvoiceView, definitions: Definition[]): Facts`
  - `requireFacts(facts: Facts, keys: string[]): { ok: true, values: string[] } | { ok: false, paths: string[], reasons: string[] }`
  - `Share`: `ShareKnown | ShareWithoutCost | ShareUnreadable`, that is `{ status: "known", base, materialsCost }`, or `{ status: "unknown", why: "missing-cost", paths, base, invoicedMaterials }`, or `{ status: "unknown", why: "adjustments" | "unlabelled" | "unreadable-total" | "no-base", paths }`; amounts are `Decimal` and paths are `string[]`
  - `materialsShare(invoice: InvoiceView, facts: Facts): Share`
- Produces, in `src/claims.mjs`:
  - `hasReducedVat(line: LineView): boolean`, `hasTaxedVat(line: LineView): boolean`, `hasReverseCharge(line: LineView): boolean`
  - `linesWhere(invoice: InvoiceView, test: (line: LineView) => boolean): number[]`
  - `claimsRenovationReducedRate(invoice: InvoiceView, facts: Facts): boolean`
- Produces, in `test-helpers/invoice.mjs`: `DEFINITIONS`, `reduced()`, `general()`, `reverseCharge()`, `line(total, taxes, meta?)`, `renovationFacts()`, `renovationInvoice(overrides?)`, `renovationWith(changes, leaveOut?)`, `subcontractFacts()`, `subcontractInvoice(overrides?)`

- [x] **Step 1: Create the test helper `test-helpers/invoice.mjs`**

```js
// @ts-check
import { loadDefinitions } from "../src/definitions.mjs";

/**
 * @typedef {import("../src/facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../src/facts.mjs").LineView} LineView
 * @typedef {import("@invopop/gobl").tax.Combo} Combo
 */

export const DEFINITIONS = loadDefinitions();

/** @returns {Combo[]} VAT at 10%, as GOBL returns it after a build */
export function reduced() {
  return [{ cat: "VAT", key: "standard", rate: "reduced", percent: "10.0%" }];
}

/** @returns {Combo[]} VAT at 21%, as GOBL returns it after a build */
export function general() {
  return [{ cat: "VAT", key: "standard", rate: "general", percent: "21.0%" }];
}

/** @returns {Combo[]} reverse charge, as GOBL returns it after a build */
export function reverseCharge() {
  return [{ cat: "VAT", key: "reverse-charge" }];
}

/**
 * A built line with only the fields the checker reads.
 * @param {string} total
 * @param {Combo[]} taxes
 * @param {Record<string, string>} [meta] the item's meta
 * @returns {LineView}
 */
export function line(total, taxes, meta) {
  return { item: meta === undefined ? {} : { meta }, taxes, total };
}

/** @returns {Record<string, string>} the facts of a renovation that qualifies for the reduced rate */
export function renovationFacts() {
  return {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01",
  };
}

/**
 * A qualifying renovation: 6000.00 of labour and 4000.00 of materials that cost 3200.00, both at 10%.
 * @param {Partial<InvoiceView>} [overrides] top-level fields to replace
 * @returns {InvoiceView}
 */
export function renovationInvoice(overrides = {}) {
  return {
    meta: renovationFacts(),
    lines: [
      line("6000.00", reduced(), { "construction-cost": "labour" }),
      line("4000.00", reduced(), { "construction-cost": "materials", "materials-cost": "3200.00" }),
    ],
    ...overrides,
  };
}

/**
 * A qualifying renovation with some invoice facts changed or left out.
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 * @returns {InvoiceView}
 */
export function renovationWith(changes, leaveOut = []) {
  const meta = Object.fromEntries(
    Object.entries({ ...renovationFacts(), ...changes }).filter(([key]) => !leaveOut.includes(key)),
  );
  return renovationInvoice({ meta });
}

/** @returns {Record<string, string>} the facts of a subcontractor working for the main contractor of a new building */
export function subcontractFacts() {
  return {
    "construction-work": "construction",
    "customer-kind": "business",
    "customer-role": "main-contractor",
  };
}

/**
 * A subcontractor's invoice under reverse charge: 18000.00 of work on a new building.
 * @param {Partial<InvoiceView>} [overrides] top-level fields to replace
 * @returns {InvoiceView}
 */
export function subcontractInvoice(overrides = {}) {
  return {
    meta: subcontractFacts(),
    lines: [line("18000.00", reverseCharge(), { "construction-cost": "labour" })],
    ...overrides,
  };
}
```

- [x] **Step 2: Write the failing test `test/facts.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { materialsShare, readFacts, requireFacts } from "../src/facts.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationFacts,
  renovationInvoice,
} from "../test-helpers/invoice.mjs";

describe("readFacts", () => {
  test("an invoice without construction facts declares nothing", () => {
    const facts = readFacts({ lines: [line("100.00", general())] }, DEFINITIONS);
    assert.equal(facts.declared, false);
    assert.equal(facts.values.size, 0);
    assert.deepEqual(facts.rejected, []);
    assert.deepEqual(facts.lines, [
      { index: 0, operation: "main", cost: undefined, materialsCost: undefined },
    ]);
  });

  test("keeps valid invoice facts and ignores keys it does not know", () => {
    const facts = readFacts({ meta: { ...renovationFacts(), "project-code": "X-1" } }, DEFINITIONS);
    assert.equal(facts.declared, true);
    assert.equal(facts.values.get("construction-work"), "renovation");
    assert.equal(facts.values.get("works-started"), "2026-06-01");
    assert.equal(facts.values.has("project-code"), false);
  });

  test("sets invalid values aside, with their path", () => {
    const facts = readFacts({ meta: { "customer-kind": "company" } }, DEFINITIONS);
    assert.equal(facts.declared, true);
    assert.equal(facts.values.has("customer-kind"), false);
    assert.deepEqual(
      facts.rejected.map(({ key, path, value }) => ({ key, path, value })),
      [{ key: "customer-kind", path: "$.meta.customer-kind", value: "company" }],
    );
  });

  test("reads each line's cost, materials cost and operation", () => {
    const facts = readFacts(
      {
        lines: [
          line("4000.00", reduced(), { "construction-cost": "materials", "materials-cost": "3200.00" }),
          line("500.00", general(), { "construction-operation": "appliance-sale" }),
          line("10.00", reduced(), { "materials-cost": "cheap" }),
        ],
      },
      DEFINITIONS,
    );
    assert.equal(facts.declared, true);
    assert.deepEqual(facts.lines, [
      { index: 0, operation: "main", cost: "materials", materialsCost: { units: 320000n, scale: 2 } },
      { index: 1, operation: "appliance-sale", cost: undefined, materialsCost: undefined },
      { index: 2, operation: "main", cost: undefined, materialsCost: undefined },
    ]);
    assert.deepEqual(
      facts.rejected.map((fact) => fact.path),
      ["$.lines[2].item.meta.materials-cost"],
    );
  });
});

describe("requireFacts", () => {
  test("returns the values in the order asked when every fact is valid", () => {
    const facts = readFacts({ meta: renovationFacts() }, DEFINITIONS);
    assert.deepEqual(requireFacts(facts, ["works-started", "construction-work"]), {
      ok: true,
      values: ["2026-06-01", "renovation"],
    });
  });

  test("explains each fact that is missing or not valid", () => {
    const facts = readFacts(
      { meta: { "construction-work": "renovation", "customer-role": "boss" } },
      DEFINITIONS,
    );
    assert.deepEqual(requireFacts(facts, ["construction-work", "customer-role", "customer-kind"]), {
      ok: false,
      paths: ["$.meta.customer-role", "$.meta.customer-kind"],
      reasons: [
        'customer-role is "boss", which is not developer, main-contractor, subcontractor or other',
        "customer-kind is not declared",
      ],
    });
  });
});

describe("materialsShare", () => {
  test("adds up the base and the declared materials cost of the operation", () => {
    const invoice = renovationInvoice();
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "known",
      base: { units: 1000000n, scale: 2 },
      materialsCost: { units: 320000n, scale: 2 },
    });
  });

  test("uses each line's total after its own discount", () => {
    const invoice = renovationInvoice({
      lines: [
        line("6000.00", reduced(), { "construction-cost": "labour" }),
        line("4050.00", reduced(), { "construction-cost": "materials", "materials-cost": "3000.00" }),
      ],
    });
    const share = materialsShare(invoice, readFacts(invoice, DEFINITIONS));
    assert.ok(share.status === "known");
    assert.deepEqual(share.base, { units: 1005000n, scale: 2 });
  });

  test("leaves out the lines of other operations", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", reduced(), { "construction-cost": "labour" }),
        line("500.00", general(), { "construction-operation": "appliance-sale" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "known",
      base: { units: 100000n, scale: 2 },
      materialsCost: { units: 0n, scale: 0 },
    });
  });

  test("cannot judge while a line of the operation is not labelled", () => {
    const invoice = renovationInvoice({ lines: [line("1000.00", reduced())] });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "unlabelled",
      paths: ["$.lines[0].item.meta.construction-cost"],
    });
  });

  test("without the materials cost, reports what the materials were invoiced at", () => {
    const invoice = renovationInvoice({
      lines: [
        line("5000.00", reduced(), { "construction-cost": "labour" }),
        line("5000.00", reduced(), { "construction-cost": "materials" }),
      ],
    });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "missing-cost",
      paths: ["$.lines[1].item.meta.materials-cost"],
      base: { units: 1000000n, scale: 2 },
      invoicedMaterials: { units: 500000n, scale: 2 },
    });
  });

  test("cannot split invoice-level discounts or charges", () => {
    const invoice = renovationInvoice({ discounts: [{}], charges: [{}] });
    assert.deepEqual(materialsShare(invoice, readFacts(invoice, DEFINITIONS)), {
      status: "unknown",
      why: "adjustments",
      paths: ["$.discounts", "$.charges"],
    });
  });

  test("cannot judge an unreadable total or an operation without a positive base", () => {
    const unreadable = renovationInvoice({
      lines: [line("n/a", reduced(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(materialsShare(unreadable, readFacts(unreadable, DEFINITIONS)), {
      status: "unknown",
      why: "unreadable-total",
      paths: ["$.lines[0].total"],
    });
    const zero = renovationInvoice({ lines: [line("0.00", reduced(), { "construction-cost": "labour" })] });
    assert.deepEqual(materialsShare(zero, readFacts(zero, DEFINITIONS)), {
      status: "unknown",
      why: "no-base",
      paths: ["$.lines[0].total"],
    });
  });
});
```

- [x] **Step 3: Write the failing test `test/claims.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  claimsRenovationReducedRate,
  hasReducedVat,
  hasReverseCharge,
  hasTaxedVat,
  linesWhere,
} from "../src/claims.mjs";
import { readFacts } from "../src/facts.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationInvoice,
  reverseCharge,
} from "../test-helpers/invoice.mjs";

describe("line claims", () => {
  test("tell reduced VAT, taxed VAT and reverse charge apart", () => {
    const lines = [
      line("1.00", reduced()),
      line("1.00", general()),
      line("1.00", reverseCharge()),
      line("1.00", []),
    ];
    assert.deepEqual(
      lines.map((l) => [hasReducedVat(l), hasTaxedVat(l), hasReverseCharge(l)]),
      [
        [true, true, false],
        [false, true, false],
        [false, false, true],
        [false, false, false],
      ],
    );
  });

  test("linesWhere returns the positions of the matching lines", () => {
    const invoice = {
      lines: [line("1.00", general()), line("1.00", reverseCharge()), line("1.00", reverseCharge())],
    };
    assert.deepEqual(linesWhere(invoice, hasReverseCharge), [1, 2]);
  });
});

describe("claimsRenovationReducedRate", () => {
  test("is true for a renovation with reduced VAT on its lines", () => {
    const invoice = renovationInvoice();
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), true);
  });

  test("is false when the work is not declared as a renovation", () => {
    const invoice = renovationInvoice({ meta: { "construction-work": "construction" } });
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), false);
  });

  test("is false when only a line outside the operation has reduced VAT", () => {
    const invoice = renovationInvoice({
      lines: [
        line("1000.00", general(), { "construction-cost": "labour" }),
        line("50.00", reduced(), { "construction-operation": "other-sale" }),
      ],
    });
    assert.equal(claimsRenovationReducedRate(invoice, readFacts(invoice, DEFINITIONS)), false);
  });
});

/**
 * Compiles only if a full GOBL invoice fits the view the checker reads.
 * @param {import("@invopop/gobl").bill.Invoice} invoice
 * @returns {import("../src/facts.mjs").InvoiceView}
 */
function asView(invoice) {
  return invoice;
}

describe("InvoiceView", () => {
  test("a full GOBL invoice fits it (checked by npm run typecheck)", () => {
    assert.equal(typeof asView, "function");
  });
});
```

- [x] **Step 4: Run the tests and watch them fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/facts.mjs` and `src/claims.mjs`.

- [x] **Step 5: Implement `src/facts.mjs`**

```js
// @ts-check
import { describeAllowed, isAllowed } from "./definitions.mjs";
import { parseDecimal, sumDecimals } from "./money.mjs";

/**
 * @typedef {import("./definitions.mjs").Definition} Definition
 * @typedef {import("./money.mjs").Decimal} Decimal
 */

/**
 * The parts of a built GOBL line the checker reads.
 * @typedef {object} LineView
 * @property {{ meta?: Record<string, string> }} item
 * @property {import("@invopop/gobl").tax.Combo[]} [taxes]
 * @property {string} [total]
 */

/**
 * The parts of a built GOBL invoice the checker reads. A full `bill.Invoice` fits it.
 * @typedef {object} InvoiceView
 * @property {string} [type]
 * @property {Record<string, string>} [meta]
 * @property {LineView[]} [lines]
 * @property {{ taxes?: unknown[] }[]} [discounts]
 * @property {unknown[]} [charges]
 * @property {{ text: string }[]} [notes]
 */

/**
 * @typedef {object} RejectedFact
 * @property {string} key
 * @property {string} path
 * @property {string} value
 * @property {Definition} definition
 */

/**
 * @typedef {object} LineFacts
 * @property {number} index position in `invoice.lines`
 * @property {string} operation `main` unless the line declares another operation
 * @property {string | undefined} cost the valid `construction-cost`, if any
 * @property {Decimal | undefined} materialsCost the valid `materials-cost`, if any
 */

/**
 * @typedef {object} Facts
 * @property {boolean} declared whether any construction fact is present, valid or not
 * @property {Map<string, string>} values the valid invoice-level facts
 * @property {RejectedFact[]} rejected facts whose value is not allowed
 * @property {LineFacts[]} lines one entry per invoice line
 */

/**
 * @typedef {{ status: "known", base: Decimal, materialsCost: Decimal }} ShareKnown
 * @typedef {{ status: "unknown", why: "missing-cost", paths: string[], base: Decimal, invoicedMaterials: Decimal }} ShareWithoutCost
 * @typedef {{ status: "unknown", why: "adjustments" | "unlabelled" | "unreadable-total" | "no-base", paths: string[] }} ShareUnreadable
 * @typedef {ShareKnown | ShareWithoutCost | ShareUnreadable} Share
 */

/**
 * @param {Record<string, string> | undefined} meta
 * @param {Definition[]} definitions
 * @param {string} prefix the JSON path of `meta`
 * @returns {{ values: Map<string, string>, rejected: RejectedFact[] }}
 */
function readMeta(meta, definitions, prefix) {
  /** @type {Map<string, string>} */
  const values = new Map();
  /** @type {RejectedFact[]} */
  const rejected = [];
  for (const definition of definitions) {
    if (meta === undefined || !Object.hasOwn(meta, definition.key)) {
      continue;
    }
    const value = meta[definition.key];
    if (isAllowed(definition, value)) {
      values.set(definition.key, value);
    } else {
      const path = `${prefix}.${definition.key}`;
      rejected.push({ key: definition.key, path, value: String(value), definition });
    }
  }
  return { values, rejected };
}

/**
 * Reads the construction facts declared in `meta`, keeping valid and invalid values apart.
 * @param {InvoiceView} invoice
 * @param {Definition[]} definitions
 * @returns {Facts}
 */
export function readFacts(invoice, definitions) {
  const invoiceDefinitions = definitions.filter((definition) => definition.level === "invoice");
  const itemDefinitions = definitions.filter((definition) => definition.level === "item");
  const head = readMeta(invoice.meta, invoiceDefinitions, "$.meta");
  const rejected = [...head.rejected];
  let declared = head.values.size > 0 || head.rejected.length > 0;
  /** @type {LineFacts[]} */
  const lines = [];
  for (const [index, line] of (invoice.lines ?? []).entries()) {
    const item = readMeta(line.item.meta, itemDefinitions, `$.lines[${index}].item.meta`);
    rejected.push(...item.rejected);
    declared = declared || item.values.size > 0 || item.rejected.length > 0;
    const materialsCost = item.values.get("materials-cost");
    lines.push({
      index,
      operation: item.values.get("construction-operation") ?? "main",
      cost: item.values.get("construction-cost"),
      materialsCost: materialsCost === undefined ? undefined : (parseDecimal(materialsCost) ?? undefined),
    });
  }
  return { declared, values: head.values, rejected, lines };
}

/**
 * The values of invoice-level facts in the order asked, or a path and a reason for each one
 * that is missing or not valid.
 * @param {Facts} facts
 * @param {string[]} keys
 * @returns {{ ok: true, values: string[] } | { ok: false, paths: string[], reasons: string[] }}
 */
export function requireFacts(facts, keys) {
  /** @type {string[]} */
  const values = [];
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const reasons = [];
  for (const key of keys) {
    const value = facts.values.get(key);
    if (value !== undefined) {
      values.push(value);
      continue;
    }
    const path = `$.meta.${key}`;
    const rejected = facts.rejected.find((fact) => fact.path === path);
    paths.push(path);
    reasons.push(
      rejected
        ? `${key} is "${rejected.value}", which is not ${describeAllowed(rejected.definition)}`
        : `${key} is not declared`,
    );
  }
  return paths.length === 0 ? { ok: true, values } : { ok: false, paths, reasons };
}

/**
 * The base and the materials cost of the construction operation (`main`), or why they cannot be known.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Share}
 */
export function materialsShare(invoice, facts) {
  const adjustments = [];
  if ((invoice.discounts ?? []).length > 0) {
    adjustments.push("$.discounts");
  }
  if ((invoice.charges ?? []).length > 0) {
    adjustments.push("$.charges");
  }
  if (adjustments.length > 0) {
    return { status: "unknown", why: "adjustments", paths: adjustments };
  }

  const operation = facts.lines.filter((line) => line.operation === "main");
  const unlabelled = operation.filter((line) => line.cost === undefined);
  if (unlabelled.length > 0) {
    const paths = unlabelled.map((line) => `$.lines[${line.index}].item.meta.construction-cost`);
    return { status: "unknown", why: "unlabelled", paths };
  }

  /** @type {{ line: LineFacts, total: Decimal }[]} */
  const priced = [];
  for (const line of operation) {
    const total = parseDecimal(invoice.lines?.[line.index]?.total);
    if (total === null) {
      return { status: "unknown", why: "unreadable-total", paths: [`$.lines[${line.index}].total`] };
    }
    priced.push({ line, total });
  }
  const base = sumDecimals(priced.map((entry) => entry.total));
  if (base.units <= 0n) {
    const paths = priced.map((entry) => `$.lines[${entry.line.index}].total`);
    return { status: "unknown", why: "no-base", paths };
  }

  const materials = priced.filter((entry) => entry.line.cost === "materials");
  const withoutCost = materials.filter((entry) => entry.line.materialsCost === undefined);
  if (withoutCost.length > 0) {
    return {
      status: "unknown",
      why: "missing-cost",
      paths: withoutCost.map((entry) => `$.lines[${entry.line.index}].item.meta.materials-cost`),
      base,
      invoicedMaterials: sumDecimals(materials.map((entry) => entry.total)),
    };
  }
  const costs = materials.flatMap((entry) => (entry.line.materialsCost ? [entry.line.materialsCost] : []));
  return { status: "known", base, materialsCost: sumDecimals(costs) };
}
```

- [x] **Step 6: Implement `src/claims.mjs`**

```js
// @ts-check

/**
 * @typedef {import("./facts.mjs").Facts} Facts
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./facts.mjs").LineView} LineView
 * @typedef {import("@invopop/gobl").tax.Combo} Combo
 */

/**
 * @param {LineView} line
 * @param {(tax: Combo) => boolean} test
 * @returns {boolean}
 */
function hasVat(line, test) {
  return (line.taxes ?? []).some((tax) => tax.cat === "VAT" && test(tax));
}

/**
 * @param {LineView} line
 * @returns {boolean} whether the line carries VAT at the reduced rate
 */
export function hasReducedVat(line) {
  return hasVat(line, (tax) => tax.rate === "reduced");
}

/**
 * @param {LineView} line
 * @returns {boolean} whether the line carries VAT that is charged, at any rate
 */
export function hasTaxedVat(line) {
  return hasVat(line, (tax) => (tax.key ?? "standard") === "standard");
}

/**
 * @param {LineView} line
 * @returns {boolean} whether the line is under reverse charge
 */
export function hasReverseCharge(line) {
  return hasVat(line, (tax) => tax.key === "reverse-charge");
}

/**
 * The positions of the lines that pass `test`.
 * @param {InvoiceView} invoice
 * @param {(line: LineView) => boolean} test
 * @returns {number[]}
 */
export function linesWhere(invoice, test) {
  /** @type {number[]} */
  const indexes = [];
  for (const [index, line] of (invoice.lines ?? []).entries()) {
    if (test(line)) {
      indexes.push(index);
    }
  }
  return indexes;
}

/**
 * Whether the invoice claims the reduced rate for a renovation: the work is declared as a
 * renovation and a line of the construction operation carries reduced VAT.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {boolean}
 */
export function claimsRenovationReducedRate(invoice, facts) {
  if (facts.values.get("construction-work") !== "renovation") {
    return false;
  }
  return facts.lines.some((line) => {
    const gobl = invoice.lines?.[line.index];
    return line.operation === "main" && gobl !== undefined && hasReducedVat(gobl);
  });
}
```

- [x] **Step 7: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 40`, `# fail 0`.

- [x] **Step 8: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors. If `typecheck` rejects `asView`, a full GOBL invoice does not fit `InvoiceView`: fix the view, not the test.

- [x] **Step 9: Commit**

```bash
git add src/facts.mjs src/claims.mjs test-helpers/invoice.mjs test/facts.test.mjs test/claims.test.mjs
git commit -m "feat: read construction facts and what an invoice claims" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

- [x] **Step 10: Quality checkpoint 1**

Follow "Quality checkpoints" for Tasks 1 to 4: `npm run verify`, the structure review, the `simplify` skill, and a `refactor: cleanups at checkpoint 1` commit if anything changed.

---

### Task 5: Rule `SCI-REDUCED-RATE-01`, the cost of the materials

> **Changed while executing (16 Sep 2026).** Two assertions added inside existing tests, so the count stays at 46. The warning test also runs 4000.01 of 10000.00 and expects "40.01%": without it, a limit of 41% or 45% passed every test. The last test also runs a `debit-note`, which its name promised.

**Files:**
- Modify: `src/findings.mjs` (add the `Rule` type)
- Create: `src/rules/reduced-rate-material-share.mjs`
- Test: `test/rules/reduced-rate-material-share.test.mjs`

**Interfaces:**
- Consumes: `readFacts`, `materialsShare`, `InvoiceView`, `Facts` (Task 4); `claimsRenovationReducedRate` (Task 4); `makeFinding` (Task 2); `SOURCES` (Task 2); `exceedsPercent`, `formatPercent` (Task 1).
- Produces:
  - `Rule` in `src/findings.mjs`: `{ code: string, id: string, sources: readonly Source[], needsFacts: boolean, run: (invoice: InvoiceView, facts: Facts) => Finding[] }`
  - `reducedRateMaterialShare: Rule`, exported from `src/rules/reduced-rate-material-share.mjs`

- [x] **Step 1: Add the `Rule` type to `src/findings.mjs`**

Insert right after the `RuleInfo` typedef:

```js
/**
 * A check over one built invoice.
 * @typedef {object} Rule
 * @property {string} code
 * @property {string} id
 * @property {readonly Source[]} sources
 * @property {boolean} needsFacts true when the rule only runs on invoices that declare construction facts
 * @property {(invoice: import("./facts.mjs").InvoiceView, facts: import("./facts.mjs").Facts) => Finding[]} run
 */
```

- [x] **Step 2: Write the failing test `test/rules/reduced-rate-material-share.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateMaterialShare as rule } from "../../src/rules/reduced-rate-material-share.mjs";
import {
  DEFINITIONS,
  general,
  line,
  reduced,
  renovationInvoice,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

/**
 * A renovation with a base of 10000.00, half of it invoiced as materials.
 * @param {Record<string, string>} materialsMeta the item meta of the materials line
 */
function halfMaterials(materialsMeta) {
  return renovationInvoice({
    lines: [
      line("5000.00", reduced(), { "construction-cost": "labour" }),
      line("5000.00", reduced(), materialsMeta),
    ],
  });
}

describe("reduced-rate-material-share", () => {
  test("says nothing when the materials cost 40% of the base or less", () => {
    assert.deepEqual(run(renovationInvoice()), []);
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4000.00" })),
      [],
    );
  });

  test("warns when the declared cost is above 40% of the base", () => {
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "4600.00" })),
      [
        {
          code: "SCI-REDUCED-RATE-01",
          rule: "reduced-rate-material-share",
          severity: "warn",
          paths: ["$.lines[1].item.meta.materials-cost"],
          message:
            "Materials cost 46.00% of the operation's base. The reduced rate for a renovation allows 40% at most.",
          sources: [
            {
              title: "Ley 37/1992, art. 91.Uno.2.10º",
              url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740",
            },
          ],
        },
      ],
    );
  });

  test("looks at what the materials cost, not at what they are invoiced at", () => {
    assert.deepEqual(
      run(halfMaterials({ "construction-cost": "materials", "materials-cost": "3900.00" })),
      [],
    );
  });

  test("without the cost, cannot judge and shows the invoiced share instead", () => {
    const findings = run(halfMaterials({ "construction-cost": "materials" }));
    assert.deepEqual(
      findings.map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "unknown",
          paths: ["$.lines[1].item.meta.materials-cost"],
          message:
            "The cost of the materials is not declared. Invoiced, they are 50.00% of the base, but the limit is on what they cost, which can be less.",
        },
      ],
    );
  });

  test("cannot judge unlabelled lines or invoice-level discounts", () => {
    const unlabelled = renovationInvoice({ lines: [line("1000.00", reduced())] });
    assert.deepEqual(
      run(unlabelled).map((finding) => finding.message),
      [
        "Some lines of the operation have no valid construction-cost. Any of them could be materials, so the 40% limit cannot be checked.",
      ],
    );
    assert.deepEqual(
      run(renovationInvoice({ discounts: [{}] })).map((finding) => finding.message),
      [
        "The invoice has invoice-level discounts or charges. They cannot be split between labour and materials, so the 40% limit cannot be checked.",
      ],
    );
  });

  test("does not run without a renovation at the reduced rate, or on credit and debit notes", () => {
    const generalRate = renovationInvoice({
      lines: [line("100.00", general(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(run(generalRate), []);
    const creditNote = { ...halfMaterials({ "construction-cost": "materials" }), type: "credit-note" };
    assert.deepEqual(run(creditNote), []);
  });
});
```

- [x] **Step 3: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/rules/reduced-rate-material-share.mjs`.

- [x] **Step 4: Implement `src/rules/reduced-rate-material-share.mjs`**

```js
// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { materialsShare } from "../materials-share.mjs";
import { makeFinding } from "../findings.mjs";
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
  adjustments:
    "The invoice has invoice-level discounts or charges. They cannot be split between labour and materials, so the 40% limit cannot be checked.",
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
    const message =
      share.why === "missing-cost"
        ? `The cost of the materials is not declared. Invoiced, they are ${formatPercent(share.invoicedMaterials, share.base)} of the base, but the limit is on what they cost, which can be less.`
        : CANNOT_CHECK[share.why];
    return [makeFinding(INFO, "unknown", share.paths, message)];
  }
  if (!exceedsPercent(share.materialsCost, share.base, 40n)) {
    return [];
  }
  const paths = facts.lines
    .filter((line) => line.operation === "main" && line.cost === "materials")
    .map((line) => `$.lines[${line.index}].item.meta.materials-cost`);
  const percent = formatPercent(share.materialsCost, share.base);
  const message = `Materials cost ${percent} of the operation's base. The reduced rate for a renovation allows 40% at most.`;
  return [makeFinding(INFO, "warn", paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateMaterialShare = { ...INFO, needsFacts: true, run };
```

- [x] **Step 5: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 46`, `# fail 0`.

- [x] **Step 6: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 7: Commit**

```bash
git add src/findings.mjs src/rules/reduced-rate-material-share.mjs test/rules/reduced-rate-material-share.test.mjs
git commit -m "feat: check the 40% limit on the cost of materials" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 6: Rule `SCI-REDUCED-RATE-02`, two years since the dwelling was finished

> **Changed while executing (17 Sep 2026).** `twoYearsAfter` returns a time value instead of text. As text, two years after 9998 is `10000-…`, which sorts before `2026-…`, so a dwelling "finished" on 9999-12-31, a common placeholder for an unknown date, passed in silence (checked: the plan's code returned no finding). When the works started before the dwelling was finished, the message says "before" instead of "less than two years after". The comment cites how the Código Civil counts years (art. 5.1, `#art5`, checked in the BOE's consolidated text: "de fecha a fecha", and "el último del mes" when that day does not exist). Two assertions added inside existing tests, so the count stays at 51: the placeholder date, and a renovation at the general rate, since a rule that ignored the rate passed every test. Twelve mutations of the rule, each caught by a test. The code below is what was committed.

**Files:**
- Create: `src/rules/reduced-rate-dwelling-age.mjs`
- Test: `test/rules/reduced-rate-dwelling-age.test.mjs`

**Interfaces:**
- Consumes: `readFacts`, `requireFacts` (Task 4); `claimsRenovationReducedRate` (Task 4); `makeFinding`, `Rule` (Tasks 2 and 5); `SOURCES` (Task 2).
- Produces: `reducedRateDwellingAge: Rule`, exported from `src/rules/reduced-rate-dwelling-age.mjs`

- [x] **Step 1: Write the failing test `test/rules/reduced-rate-dwelling-age.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateDwellingAge as rule } from "../../src/rules/reduced-rate-dwelling-age.mjs";
import { DEFINITIONS, general, line, renovationWith } from "../../test-helpers/invoice.mjs";

/**
 * Runs the rule on a qualifying renovation with some facts changed or left out.
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 */
function run(changes, leaveOut = []) {
  const invoice = renovationWith(changes, leaveOut);
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-dwelling-age", () => {
  test("says nothing when the works started two years or more after the dwelling was finished", () => {
    assert.deepEqual(run({}), []);
    assert.deepEqual(run({ "dwelling-finished": "2024-06-01", "works-started": "2026-06-01" }), []);
  });

  test("warns when the works started even one day before the two years", () => {
    assert.deepEqual(run({ "dwelling-finished": "2024-06-01", "works-started": "2026-05-31" }), [
      {
        code: "SCI-REDUCED-RATE-02",
        rule: "reduced-rate-dwelling-age",
        severity: "warn",
        paths: ["$.meta.dwelling-finished", "$.meta.works-started"],
        message:
          "The works started on 2026-05-31, less than two years after the dwelling was finished on 2024-06-01. The reduced rate for a renovation needs at least two years.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
    // 9999-12-31 is a placeholder some systems use for an unknown date: it is still a date.
    assert.deepEqual(
      run({ "dwelling-finished": "9999-12-31" }).map((finding) => finding.message),
      [
        "The works started on 2026-06-01, before the dwelling was finished on 9999-12-31. The reduced rate for a renovation needs at least two years.",
      ],
    );
  });

  test("counts two years from 29 February until 28 February", () => {
    assert.deepEqual(run({ "dwelling-finished": "2024-02-29", "works-started": "2026-02-28" }), []);
    assert.equal(
      run({ "dwelling-finished": "2024-02-29", "works-started": "2026-02-27" })[0]?.severity,
      "warn",
    );
  });

  test("cannot judge when a date is missing or not valid", () => {
    const findings = run({ "dwelling-finished": "2004-13-01" }, ["works-started"]);
    assert.deepEqual(
      findings.map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "unknown",
          paths: ["$.meta.dwelling-finished", "$.meta.works-started"],
          message:
            'The two-year condition cannot be checked: dwelling-finished is "2004-13-01", which is not a date written as YYYY-MM-DD; works-started is not declared.',
        },
      ],
    );
  });

  test("does not run when no renovation is claimed at the reduced rate", () => {
    assert.deepEqual(
      run({ "construction-work": "construction", "dwelling-finished": "2026-01-01" }),
      [],
    );
    const generalRate = {
      ...renovationWith({ "dwelling-finished": "2026-01-01" }),
      lines: [line("10000.00", general(), { "construction-cost": "labour" })],
    };
    assert.deepEqual(rule.run(generalRate, readFacts(generalRate, DEFINITIONS)), []);
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/rules/reduced-rate-dwelling-age.mjs`.

- [x] **Step 3: Implement `src/rules/reduced-rate-dwelling-age.mjs`**

```js
// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-02",
  id: "reduced-rate-dwelling-age",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * The same date two years later, as a time value. Years count from date to date and, when the
 * month they end in has no such day, as with 29 February, they end on its last day (Código Civil,
 * art. 5.1: https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763#art5). Not text: two years after
 * 9998 the year has five digits, and "10000-..." sorts before "2026-..." as text.
 * @param {string} date a valid YYYY-MM-DD date
 * @returns {number} milliseconds since 1970-01-01 UTC, at the start of that day
 */
function twoYearsAfter(date) {
  const [year, month, day] = date.split("-").map(Number);
  const lastDayOfMonth = new Date(Date.UTC(year + 2, month, 0)).getUTCDate();
  return Date.UTC(year + 2, month - 1, Math.min(day, lastDayOfMonth));
}

/**
 * Condition b) of art. 91.Uno.2.10º: the construction or rehabilitation of the dwelling must
 * have finished at least two years before the works started.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (!claimsRenovationReducedRate(invoice, facts)) {
    return [];
  }
  const dates = requireFacts(facts, ["dwelling-finished", "works-started"]);
  if (!dates.ok) {
    const message = `The two-year condition cannot be checked: ${dates.reasons.join("; ")}.`;
    return [makeFinding(INFO, "unknown", dates.paths, message)];
  }
  const [finished, started] = dates.values;
  const startedAt = Date.parse(started);
  if (startedAt >= twoYearsAfter(finished)) {
    return [];
  }
  const when = startedAt < Date.parse(finished) ? "before" : "less than two years after";
  const message = `The works started on ${started}, ${when} the dwelling was finished on ${finished}. The reduced rate for a renovation needs at least two years.`;
  return [makeFinding(INFO, "warn", ["$.meta.dwelling-finished", "$.meta.works-started"], message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateDwellingAge = { ...INFO, needsFacts: true, run };
```

- [x] **Step 4: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 51`, `# fail 0`.

- [x] **Step 5: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 6: Commit**

```bash
git add src/rules/reduced-rate-dwelling-age.mjs test/rules/reduced-rate-dwelling-age.test.mjs
git commit -m "feat: check the two years between finishing the dwelling and starting the works" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 7: Rules `SCI-REDUCED-RATE-03` (the customer) and `SCI-REDUCED-RATE-04` (the kind of work)

> **Changed while executing (17 Sep 2026).** The spec had missed the second paragraph of art. 91.Uno.2.10º a): a community of owners also gets the reduced rate for a renovation, with no condition on the use of the dwelling (checked in the BOE's consolidated text, in force since 22 Dec 2024). With the plan's code, a community of owners was not a valid value and got an unknown. `customer-kind` gains `community-of-owners` in `conventions/facts.json`, the spec says so, and `test/definitions.test.mjs` checks the wording for two codes on `dwelling-use` instead of `customer-kind`. `reduced-rate-customer` now reads who the customer is first: a community of owners passes, a business gets a warning even when `dwelling-use` is missing (the plan's code returned an unknown), and `dwelling-use` is required only for an individual. Assertions added inside existing tests, so the count stays at 58: the community of owners, a missing `customer-kind`, a business without `dwelling-use`, and the two ways of not claiming the reduced rate (no test checked that the rule stays quiet without the claim). Sixteen mutations of the two rules, each caught by a test. The code below is what was committed.

**Files:**
- Create: `src/rules/reduced-rate-customer.mjs`, `src/rules/reduced-rate-facts-missing.mjs`
- Test: `test/rules/reduced-rate-customer.test.mjs`, `test/rules/reduced-rate-facts-missing.test.mjs`

**Interfaces:**
- Consumes: `readFacts`, `requireFacts` (Task 4); `claimsRenovationReducedRate`, `linesWhere`, `hasReducedVat` (Task 4); `makeFinding`, `Rule` (Tasks 2 and 5); `SOURCES` (Task 2); `renovationWith`, `renovationInvoice`, `line`, `general` (test helpers).
- Produces: `reducedRateCustomer: Rule`, `reducedRateFactsMissing: Rule`

- [x] **Step 1: Write the failing test `test/rules/reduced-rate-customer.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateCustomer as rule } from "../../src/rules/reduced-rate-customer.mjs";
import { DEFINITIONS, general, line, renovationWith } from "../../test-helpers/invoice.mjs";

/**
 * @param {Record<string, string>} changes
 * @param {string[]} [leaveOut]
 */
function run(changes, leaveOut = []) {
  const invoice = renovationWith(changes, leaveOut);
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-customer", () => {
  test("says nothing for a customer who qualifies, or when no renovation is claimed at the reduced rate", () => {
    assert.deepEqual(run({}), []);
    assert.deepEqual(run({ "customer-kind": "community-of-owners" }, ["dwelling-use"]), []);
    assert.deepEqual(run({ "customer-kind": "community-of-owners", "dwelling-use": "other" }), []);
    assert.deepEqual(run({ "construction-work": "construction", "customer-kind": "business" }), []);
    const generalRate = {
      ...renovationWith({ "customer-kind": "business" }),
      lines: [line("10000.00", general(), { "construction-cost": "labour" })],
    };
    assert.deepEqual(rule.run(generalRate, readFacts(generalRate, DEFINITIONS)), []);
  });

  test("warns when the customer is declared as a business", () => {
    assert.deepEqual(run({ "customer-kind": "business" }), [
      {
        code: "SCI-REDUCED-RATE-03",
        rule: "reduced-rate-customer",
        severity: "warn",
        paths: ["$.meta.customer-kind"],
        message:
          "The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: the customer is declared as a business.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
    assert.deepEqual(
      run({ "customer-kind": "business" }, ["dwelling-use"]).map(({ severity, paths }) => ({
        severity,
        paths,
      })),
      [{ severity: "warn", paths: ["$.meta.customer-kind"] }],
    );
  });

  test("names every problem at once", () => {
    const [finding] = run({ "customer-kind": "business", "dwelling-use": "other" });
    assert.deepEqual(finding?.paths, ["$.meta.customer-kind", "$.meta.dwelling-use"]);
    assert.equal(
      finding?.message,
      "The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: the customer is declared as a business; the dwelling is not declared as in private use.",
    );
  });

  test("cannot judge when a fact is missing", () => {
    assert.deepEqual(
      run({}, ["dwelling-use"]).map(({ severity, paths, message }) => ({
        severity,
        paths,
        message,
      })),
      [
        {
          severity: "unknown",
          paths: ["$.meta.dwelling-use"],
          message: "The condition on the customer cannot be checked: dwelling-use is not declared.",
        },
      ],
    );
    assert.deepEqual(
      run({ "dwelling-use": "other" }, ["customer-kind"]).map((finding) => finding.message),
      ["The condition on the customer cannot be checked: customer-kind is not declared."],
    );
  });
});
```

- [x] **Step 2: Write the failing test `test/rules/reduced-rate-facts-missing.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reducedRateFactsMissing as rule } from "../../src/rules/reduced-rate-facts-missing.mjs";
import {
  DEFINITIONS,
  general,
  line,
  renovationInvoice,
  renovationWith,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reduced-rate-facts-missing", () => {
  test("says nothing when the kind of work is declared, or when no line has reduced VAT", () => {
    assert.deepEqual(run(renovationInvoice()), []);
    const noReducedVat = renovationInvoice({
      meta: { "customer-kind": "private-individual" },
      lines: [line("100.00", general(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(run(noReducedVat), []);
  });

  test("cannot tell whether the renovation conditions apply without the kind of work", () => {
    assert.deepEqual(run(renovationWith({}, ["construction-work"])), [
      {
        code: "SCI-REDUCED-RATE-04",
        rule: "reduced-rate-facts-missing",
        severity: "unknown",
        paths: ["$.meta.construction-work"],
        message:
          "Some lines have reduced VAT, but construction-work is not declared, so it is not possible to tell whether the conditions for a renovation apply.",
        sources: [
          {
            title: "Ley 37/1992, art. 91.Uno.2.10º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91",
          },
        ],
      },
    ]);
  });

  test("names a value that is not valid", () => {
    assert.deepEqual(
      run(renovationWith({ "construction-work": "reforma" })).map((finding) => finding.message),
      [
        'Some lines have reduced VAT, but construction-work is "reforma", which is not renovation, rehabilitation, construction, urbanization or other, so it is not possible to tell whether the conditions for a renovation apply.',
      ],
    );
  });
});
```

- [x] **Step 3: Run the tests and watch them fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for both rule files.

- [x] **Step 4: Implement `src/rules/reduced-rate-customer.mjs`**

```js
// @ts-check
import { claimsRenovationReducedRate } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-03",
  id: "reduced-rate-customer",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * @param {{ paths: string[], reasons: string[] }} missing
 * @returns {Finding}
 */
function cannotCheck(missing) {
  const message = `The condition on the customer cannot be checked: ${missing.reasons.join("; ")}.`;
  return makeFinding(INFO, "unknown", missing.paths, message);
}

/**
 * Condition a) of art. 91.Uno.2.10º: the recipient must be an individual, not acting as a
 * business, who uses the dwelling privately. Its second paragraph also admits a community of
 * owners, with no condition on the use of the dwelling.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (!claimsRenovationReducedRate(invoice, facts)) {
    return [];
  }
  const customer = requireFacts(facts, ["customer-kind"]);
  if (!customer.ok) {
    return [cannotCheck(customer)];
  }
  const [kind] = customer.values;
  if (kind === "community-of-owners") {
    return [];
  }
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const problems = [];
  if (kind === "business") {
    paths.push("$.meta.customer-kind");
    problems.push("the customer is declared as a business");
  }
  if (facts.values.get("dwelling-use") === "other") {
    paths.push("$.meta.dwelling-use");
    problems.push("the dwelling is not declared as in private use");
  }
  if (problems.length > 0) {
    const message = `The reduced rate for a renovation needs an individual, not acting as a business, who uses the dwelling privately, or a community of owners. Here: ${problems.join("; ")}.`;
    return [makeFinding(INFO, "warn", paths, message)];
  }
  const use = requireFacts(facts, ["dwelling-use"]);
  return use.ok ? [] : [cannotCheck(use)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateCustomer = { ...INFO, needsFacts: true, run };
```

- [x] **Step 5: Implement `src/rules/reduced-rate-facts-missing.mjs`**

```js
// @ts-check
import { hasReducedVat, linesWhere } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REDUCED-RATE-04",
  id: "reduced-rate-facts-missing",
  sources: [SOURCES.reducedRateRenovation],
};

/**
 * Without a valid `construction-work`, the other reduced-rate rules cannot know whether they
 * apply. This rule says so instead of letting them stay silent.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (linesWhere(invoice, hasReducedVat).length === 0) {
    return [];
  }
  const work = requireFacts(facts, ["construction-work"]);
  if (work.ok) {
    return [];
  }
  const message = `Some lines have reduced VAT, but ${work.reasons.join("; ")}, so it is not possible to tell whether the conditions for a renovation apply.`;
  return [makeFinding(INFO, "unknown", work.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reducedRateFactsMissing = { ...INFO, needsFacts: true, run };
```

- [x] **Step 6: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 58`, `# fail 0`.

- [x] **Step 7: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 8: Commit**

```bash
git add src/rules/reduced-rate-customer.mjs src/rules/reduced-rate-facts-missing.mjs test/rules/reduced-rate-customer.test.mjs test/rules/reduced-rate-facts-missing.test.mjs conventions/facts.json test/definitions.test.mjs docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md docs/superpowers/plans/2026-09-16-spanish-construction-invoices.md
git commit -m "feat: check the customer and the kind of work behind a reduced rate" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 8: Rules `SCI-REVERSE-CHARGE-01` (scope) and `SCI-REVERSE-CHARGE-02` (missing facts)

> **Changed while executing (17 Sep 2026).** Art. 84.Uno.2º applies reverse charge only to "los empresarios o profesionales para quienes se realicen las operaciones" (checked in the BOE's consolidated text, in force since 1 Jan 2023). Two gaps followed from that. (1) A community of owners that has its building rehabilitated does not act as a business, so reverse charge does not apply (DGT ruling V1576-25, 5 Sep 2025, read on the DGT's own site), and with the plan's code the rule said nothing. `reverse-charge-scope` now flags `community-of-owners` as well as `private-individual`, and its message says the customer must be "a business acting as" the developer, the main contractor or a subcontractor. (2) A developer can be an individual or a community of owners, so with the plan's code a developer with no `customer-kind` passed in silence, against the global constraint that the checker never assumes a missing fact. `reverse-charge-facts-missing` now needs `customer-kind` when the customer is the developer; a main contractor or a subcontractor acts as a business by definition. One test added ("warns when the customer does not act as a business"), so every expected count from here on is one higher than first planned, and this plan now says so. Assertions added inside existing tests: urbanisation for a subcontractor passes, a subcontractor with no `customer-kind` passes, a developer with no `customer-kind` is unknown. Sixteen mutations of the two rules, each caught by a test. The spec's rows for both rules say the same. The code below is what was committed.

**Files:**
- Create: `src/rules/reverse-charge-scope.mjs`, `src/rules/reverse-charge-facts-missing.mjs`
- Test: `test/rules/reverse-charge-scope.test.mjs`, `test/rules/reverse-charge-facts-missing.test.mjs`

**Interfaces:**
- Consumes: `readFacts`, `requireFacts` (Task 4); `linesWhere`, `hasReverseCharge` (Task 4); `makeFinding`, `Rule` (Tasks 2 and 5); `SOURCES` (Task 2); `subcontractFacts`, `subcontractInvoice`, `line`, `general` (test helpers).
- Produces: `reverseChargeScope: Rule`, `reverseChargeFactsMissing: Rule`

- [x] **Step 1: Write the failing test `test/rules/reverse-charge-scope.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reverseChargeScope as rule } from "../../src/rules/reverse-charge-scope.mjs";
import {
  DEFINITIONS,
  general,
  line,
  subcontractFacts,
  subcontractInvoice,
} from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

/** @param {Record<string, string>} changes */
function subcontractWith(changes) {
  return subcontractInvoice({ meta: { ...subcontractFacts(), ...changes } });
}

const LAW =
  "Reverse charge in construction covers urbanisation, construction and rehabilitation work invoiced to a business acting as the developer, the main contractor or a subcontractor.";

describe("reverse-charge-scope", () => {
  test("says nothing for urbanisation, construction or rehabilitation work for the chain", () => {
    assert.deepEqual(run(subcontractInvoice()), []);
    assert.deepEqual(
      run(subcontractWith({ "construction-work": "rehabilitation", "customer-role": "developer" })),
      [],
    );
    assert.deepEqual(
      run(
        subcontractWith({ "construction-work": "urbanization", "customer-role": "subcontractor" }),
      ),
      [],
    );
  });

  test("warns when reverse charge is used for a renovation", () => {
    assert.deepEqual(run(subcontractWith({ "construction-work": "renovation" })), [
      {
        code: "SCI-REVERSE-CHARGE-01",
        rule: "reverse-charge-scope",
        severity: "warn",
        paths: ["$.meta.construction-work"],
        message: `${LAW} Here: the work is declared as a renovation.`,
        sources: [
          {
            title: "Ley 37/1992, art. 84.Uno.2º.f",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a84",
          },
        ],
      },
    ]);
  });

  test("warns when the customer does not act as a business", () => {
    // A community of owners that has its building rehabilitated, as in DGT ruling V1576-25.
    const community = subcontractWith({
      "construction-work": "rehabilitation",
      "customer-kind": "community-of-owners",
      "customer-role": "developer",
    });
    assert.deepEqual(
      run(community).map(({ severity, paths, message }) => ({ severity, paths, message })),
      [
        {
          severity: "warn",
          paths: ["$.meta.customer-kind"],
          message: `${LAW} Here: the customer is a community of owners.`,
        },
      ],
    );
    assert.deepEqual(
      run(subcontractWith({ "customer-kind": "private-individual" })).map(
        (finding) => finding.message,
      ),
      [`${LAW} Here: the customer is a private individual.`],
    );
  });

  test("names every problem at once", () => {
    const [finding] = run(
      subcontractWith({
        "construction-work": "other",
        "customer-kind": "private-individual",
        "customer-role": "other",
      }),
    );
    assert.deepEqual(finding?.paths, [
      "$.meta.construction-work",
      "$.meta.customer-kind",
      "$.meta.customer-role",
    ]);
    assert.equal(
      finding?.message,
      `${LAW} Here: the work is declared as neither urbanisation, construction nor rehabilitation; the customer is a private individual; the customer is not the developer, the main contractor or a subcontractor.`,
    );
  });

  test("does not run without reverse charge", () => {
    const invoice = subcontractInvoice({
      meta: { ...subcontractFacts(), "construction-work": "renovation" },
      lines: [line("100.00", general(), { "construction-cost": "labour" })],
    });
    assert.deepEqual(run(invoice), []);
  });
});
```

- [x] **Step 2: Write the failing test `test/rules/reverse-charge-facts-missing.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { reverseChargeFactsMissing as rule } from "../../src/rules/reverse-charge-facts-missing.mjs";
import { DEFINITIONS, general, line, subcontractInvoice } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("reverse-charge-facts-missing", () => {
  test("says nothing when the facts reverse charge depends on are declared", () => {
    assert.deepEqual(run(subcontractInvoice()), []);
    // A main contractor or a subcontractor acts as a business, so customer-kind is not needed.
    const subcontractor = subcontractInvoice({
      meta: { "construction-work": "construction", "customer-role": "subcontractor" },
    });
    assert.deepEqual(run(subcontractor), []);
  });

  test("cannot check reverse charge without those facts", () => {
    const invoice = subcontractInvoice({
      meta: { "construction-work": "edificio", "customer-kind": "business" },
    });
    assert.deepEqual(run(invoice), [
      {
        code: "SCI-REVERSE-CHARGE-02",
        rule: "reverse-charge-facts-missing",
        severity: "unknown",
        paths: ["$.meta.construction-work", "$.meta.customer-role"],
        message:
          'Reverse charge is used, but it cannot be checked: construction-work is "edificio", which is not renovation, rehabilitation, construction, urbanization or other; customer-role is not declared.',
        sources: [
          {
            title: "Ley 37/1992, art. 84.Uno.2º.f",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a84",
          },
        ],
      },
    ]);
    // A developer can be an individual or a community of owners, so customer-kind is needed.
    const developer = subcontractInvoice({
      meta: { "construction-work": "construction", "customer-role": "developer" },
    });
    assert.deepEqual(
      run(developer).map(({ paths, message }) => ({ paths, message })),
      [
        {
          paths: ["$.meta.customer-kind"],
          message:
            "Reverse charge is used, but it cannot be checked: customer-kind is not declared.",
        },
      ],
    );
  });

  test("does not run without reverse charge", () => {
    assert.deepEqual(run(subcontractInvoice({ meta: {}, lines: [line("100.00", general())] })), []);
  });
});
```

- [x] **Step 3: Run the tests and watch them fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for both rule files.

- [x] **Step 4: Implement `src/rules/reverse-charge-scope.mjs`**

```js
// @ts-check
import { hasReverseCharge, linesWhere } from "../claims.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REVERSE-CHARGE-01",
  id: "reverse-charge-scope",
  sources: [SOURCES.reverseChargeConstruction],
};

const WORK_OUT_OF_SCOPE = {
  renovation: "the work is declared as a renovation",
  other: "the work is declared as neither urbanisation, construction nor rehabilitation",
};

const CUSTOMER_NOT_A_BUSINESS = {
  "private-individual": "the customer is a private individual",
  "community-of-owners": "the customer is a community of owners",
};

/**
 * Art. 84.Uno.2º.f: reverse charge in construction covers the urbanisation of land and the
 * construction or rehabilitation of buildings, for a business acting as the developer, the main
 * contractor or a subcontractor. A community of owners that has its building worked on does not
 * act as a business, as a rule (DGT ruling V1576-25, 5 Sep 2025:
 * https://petete.tributos.hacienda.gob.es/consultas/?num_consulta=V1576-25). Missing facts are
 * reported by `reverse-charge-facts-missing`.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (linesWhere(invoice, hasReverseCharge).length === 0) {
    return [];
  }
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const problems = [];
  const work = facts.values.get("construction-work");
  if (work === "renovation" || work === "other") {
    paths.push("$.meta.construction-work");
    problems.push(WORK_OUT_OF_SCOPE[work]);
  }
  const kind = facts.values.get("customer-kind");
  if (kind === "private-individual" || kind === "community-of-owners") {
    paths.push("$.meta.customer-kind");
    problems.push(CUSTOMER_NOT_A_BUSINESS[kind]);
  }
  if (facts.values.get("customer-role") === "other") {
    paths.push("$.meta.customer-role");
    problems.push("the customer is not the developer, the main contractor or a subcontractor");
  }
  if (problems.length === 0) {
    return [];
  }
  const message = `Reverse charge in construction covers urbanisation, construction and rehabilitation work invoiced to a business acting as the developer, the main contractor or a subcontractor. Here: ${problems.join("; ")}.`;
  return [makeFinding(INFO, "warn", paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reverseChargeScope = { ...INFO, needsFacts: true, run };
```

- [x] **Step 5: Implement `src/rules/reverse-charge-facts-missing.mjs`**

```js
// @ts-check
import { hasReverseCharge, linesWhere } from "../claims.mjs";
import { requireFacts } from "../facts.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").Facts} Facts
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-REVERSE-CHARGE-02",
  id: "reverse-charge-facts-missing",
  sources: [SOURCES.reverseChargeConstruction],
};

/**
 * Reverse charge in construction depends on the kind of work, on the customer's role and on the
 * customer acting as a business. A main contractor or a subcontractor does so by definition, but
 * a developer can be an individual or a community of owners, so then `customer-kind` is needed.
 * @param {InvoiceView} invoice
 * @param {Facts} facts
 * @returns {Finding[]}
 */
function run(invoice, facts) {
  if (linesWhere(invoice, hasReverseCharge).length === 0) {
    return [];
  }
  const keys =
    facts.values.get("customer-role") === "developer"
      ? ["construction-work", "customer-kind", "customer-role"]
      : ["construction-work", "customer-role"];
  const needed = requireFacts(facts, keys);
  if (needed.ok) {
    return [];
  }
  const message = `Reverse charge is used, but it cannot be checked: ${needed.reasons.join("; ")}.`;
  return [makeFinding(INFO, "unknown", needed.paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const reverseChargeFactsMissing = { ...INFO, needsFacts: true, run };
```

- [x] **Step 6: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 66`, `# fail 0`.

- [x] **Step 7: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 8: Commit**

```bash
git add src/rules/reverse-charge-scope.mjs src/rules/reverse-charge-facts-missing.mjs test/rules/reverse-charge-scope.test.mjs test/rules/reverse-charge-facts-missing.test.mjs docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md docs/superpowers/plans/2026-09-16-spanish-construction-invoices.md
git commit -m "feat: check the scope of reverse charge in construction" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 9: Rules `SCI-MENTION-01` (the printed mention) and `SCI-DISCOUNT-01` (discounts without tax)

> **Changed while executing (17 Sep 2026).** (1) GOBL takes an invoice-level discount off the base of each tax the discount declares, and only those. Checked with `gobl build` on core v0.505.0: 10000.00 at 21% with a 5% discount gives 2100.00 of VAT with no `taxes`, 1995.00 with VAT, and 2100.00 again when the discount declares only IRPF. The plan's rule looked for any tax, so an IRPF-only discount passed in silence; it now looks for VAT. `InvoiceView.discounts` in `src/facts.mjs` is typed with GOBL's `tax.Combo` instead of `unknown` (the code block of Task 4 still shows `unknown[]`). The message also changed: "left out of the VAT base by GOBL" could be read as the very thing the law asks for. (2) The mention is compared without accents, case or repeated spaces, after Unicode NFD, so a note that writes the accent as a separate mark, or splits the phrase over two lines, no longer gets a false reminder; one normalised phrase replaces the list of two. Assertions added inside existing tests, so the count stays at 73: the IRPF-only discount, a discount with VAT and IRPF, and four ways to write the mention in a second note. Fourteen mutations of the two rules, each caught by a test. The spec's row for `SCI-DISCOUNT-01` says the same. The code below is what was committed.

**Files:**
- Create: `src/rules/legal-mention-not-in-json.mjs`, `src/rules/document-discount-without-tax.mjs`
- Test: `test/rules/legal-mention-not-in-json.test.mjs`, `test/rules/document-discount-without-tax.test.mjs`

**Interfaces:**
- Consumes: `readFacts` (Task 4); `linesWhere`, `hasReverseCharge`, `hasTaxedVat` (Task 4); `makeFinding`, `Rule` (Tasks 2 and 5); `SOURCES` (Task 2); `subcontractInvoice`, `line`, `general`, `reverseCharge` (test helpers).
- Produces: `legalMentionNotInJson: Rule` (`needsFacts: true`), `documentDiscountWithoutTax: Rule` (`needsFacts: false`)

- [x] **Step 1: Write the failing test `test/rules/legal-mention-not-in-json.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { legalMentionNotInJson as rule } from "../../src/rules/legal-mention-not-in-json.mjs";
import { DEFINITIONS, general, line, subcontractInvoice } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

describe("legal-mention-not-in-json", () => {
  test("reminds that the mention must be printed when no note carries it", () => {
    assert.deepEqual(run(subcontractInvoice()), [
      {
        code: "SCI-MENTION-01",
        rule: "legal-mention-not-in-json",
        severity: "unknown",
        paths: ["$.notes"],
        message:
          'The invoice uses reverse charge, but no note says "inversión del sujeto pasivo". GOBL does not add it when it builds the document, so check that whatever prints the invoice does.',
        sources: [
          {
            title: "Real Decreto 1619/2012, art. 6.1.m",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a6",
          },
        ],
      },
    ]);
  });

  test("says nothing when any note carries the mention, however it is written", () => {
    const mentions = [
      "Operación con Inversión del Sujeto Pasivo.",
      "Inversion del sujeto pasivo",
      "Inversión del sujeto pasivo", // the accent as a separate mark, as Unicode NFD writes it
      "Inversión del\nsujeto pasivo",
    ];
    for (const text of mentions) {
      const notes = [{ text: "Obra en la calle Mayor, 1." }, { text }];
      assert.deepEqual(run(subcontractInvoice({ notes })), [], text);
    }
  });

  test("does not run without reverse charge", () => {
    assert.deepEqual(run(subcontractInvoice({ lines: [line("100.00", general())] })), []);
  });
});
```

- [x] **Step 2: Write the failing test `test/rules/document-discount-without-tax.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../src/facts.mjs";
import { documentDiscountWithoutTax as rule } from "../../src/rules/document-discount-without-tax.mjs";
import { DEFINITIONS, general, line, reverseCharge } from "../../test-helpers/invoice.mjs";

/** @param {import("../../src/facts.mjs").InvoiceView} invoice */
function run(invoice) {
  return rule.run(invoice, readFacts(invoice, DEFINITIONS));
}

const TAXED_LINES = [line("10000.00", general())];
const DISCOUNT_WITH_VAT = { taxes: [{ cat: "VAT", rate: "general" }] };
const DISCOUNT_WITH_IRPF = { taxes: [{ cat: "IRPF", percent: "1.0%" }] };

describe("document-discount-without-tax", () => {
  test("warns about invoice-level discounts that declare no VAT", () => {
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_VAT, {}] }), [
      {
        code: "SCI-DISCOUNT-01",
        rule: "document-discount-without-tax",
        severity: "warn",
        paths: ["$.discounts[1]"],
        message:
          "GOBL does not take an invoice-level discount off the VAT base unless the discount declares VAT, so VAT is charged on money the customer does not pay. The law leaves discounts granted at the time of the operation out of the base.",
        sources: [
          {
            title: "Ley 37/1992, art. 78.Tres.2º",
            url: "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a78",
          },
        ],
      },
    ]);
    // A discount that declares only IRPF lowers the IRPF base and leaves the VAT base as it was.
    assert.deepEqual(
      run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_IRPF] }).map((finding) => finding.paths),
      [["$.discounts[0]"]],
    );
  });

  test("says nothing when every discount declares its VAT, or there are no discounts", () => {
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [DISCOUNT_WITH_VAT] }), []);
    const withVatAndIrpf = { taxes: [...DISCOUNT_WITH_VAT.taxes, ...DISCOUNT_WITH_IRPF.taxes] };
    assert.deepEqual(run({ lines: TAXED_LINES, discounts: [withVatAndIrpf] }), []);
    assert.deepEqual(run({ lines: TAXED_LINES }), []);
  });

  test("says nothing when no line is taxed", () => {
    assert.deepEqual(run({ lines: [line("100.00", reverseCharge())], discounts: [{}] }), []);
  });

  test("runs on any invoice, with or without construction facts", () => {
    assert.equal(rule.needsFacts, false);
  });
});
```

- [x] **Step 3: Run the tests and watch them fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for both rule files.

- [x] **Step 4: Implement `src/rules/legal-mention-not-in-json.mjs`**

```js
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
```

- [x] **Step 5: Implement `src/rules/document-discount-without-tax.mjs`**

```js
// @ts-check
import { hasTaxedVat, linesWhere } from "../claims.mjs";
import { makeFinding } from "../findings.mjs";
import { SOURCES } from "../sources.mjs";

/**
 * @typedef {import("../facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("../findings.mjs").Finding} Finding
 */

const INFO = {
  code: "SCI-DISCOUNT-01",
  id: "document-discount-without-tax",
  sources: [SOURCES.discountsExcludedFromBase],
};

/**
 * GOBL takes an invoice-level discount off the base of each tax the discount declares, and only
 * those. Checked with `gobl build` on core v0.505.0: 10000.00 at 21% with a 5% discount gives
 * 2100.00 of VAT with no `taxes` (16 Sep 2026), 1995.00 with VAT, and 2100.00 again with IRPF
 * only (17 Sep 2026). Art. 78.Tres.2º leaves discounts granted at the time of the operation out
 * of the base.
 * @param {InvoiceView} invoice
 * @returns {Finding[]}
 */
function run(invoice) {
  if (linesWhere(invoice, hasTaxedVat).length === 0) {
    return [];
  }
  /** @type {string[]} */
  const paths = [];
  for (const [index, discount] of (invoice.discounts ?? []).entries()) {
    if (!(discount.taxes ?? []).some((tax) => tax.cat === "VAT")) {
      paths.push(`$.discounts[${index}]`);
    }
  }
  if (paths.length === 0) {
    return [];
  }
  const message =
    "GOBL does not take an invoice-level discount off the VAT base unless the discount declares VAT, so VAT is charged on money the customer does not pay. The law leaves discounts granted at the time of the operation out of the base.";
  return [makeFinding(INFO, "warn", paths, message)];
}

/** @type {import("../findings.mjs").Rule} */
export const documentDiscountWithoutTax = { ...INFO, needsFacts: false, run };
```

- [x] **Step 6: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 73`, `# fail 0`.

- [x] **Step 7: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 8: Commit**

```bash
git add src/rules/legal-mention-not-in-json.mjs src/rules/document-discount-without-tax.mjs test/rules/legal-mention-not-in-json.test.mjs test/rules/document-discount-without-tax.test.mjs src/facts.mjs docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md docs/superpowers/plans/2026-09-16-spanish-construction-invoices.md
git commit -m "feat: remind about the reverse-charge mention and flag untaxed discounts" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 10: The rule list, `check` and the text report

> **Changed while executing (17 Sep 2026).** `check` has no `rules` parameter: no test, no later task and no command passes one, so it was dead code. Two tests changed, keeping the count at 80. The no-facts test uses a line at 10% instead of 21%: with a 21% line, a `check` that ran every rule gave the same findings, so that mutation survived the plan's test (checked). At 10%, `SCI-REDUCED-RATE-04` would report the missing `construction-work` if it ran. The format test adds an unknown finding with no paths: with only a warning, a report that always counted 0 unknowns survived the plan's test (checked), and the branch that skips "at" for empty paths was never run. Twelve mutations of the three files, each caught by a test. Step 10, the quality checkpoint, is left for a fresh session. The code below is what was committed.

> **Changed at checkpoint 2 (17 Sep 2026).** The behaviour is the same, with one more test: 81 from here, and every count in Tasks 11 to 16 is one higher. `linesWhere` became `anyLine(invoice, test)`, which returns a boolean: five rules only asked whether any line passed, and `claimsRenovationReducedRate` gets each line's position as the test's second argument. `flagFacts(facts, flags)` in `src/facts.mjs` gives a path and a reason for each fact declared with a flagged value, so `reverse-charge-scope` and `reduced-rate-customer` keep their values in a table instead of two parallel lists (the scope rule wrote each value twice, in an `if` and in its table). `src/facts.mjs` now has 158 lines, still with one job. `materialsShare` also returns `paths` when the share is known, so `reduced-rate-material-share` no longer selects the materials lines a second time. `src/format.mjs` names the label width instead of an unexplained 11. Two test gaps are closed, each confirmed by a mutation that no test caught before: `reduced-rate-material-share` could run on an invoice at 21%, because the test invoice had no materials to report, and `materialsShare` could point at materials lines that did declare their cost. The new test helper `atGeneralRate` builds the 21% case for the four reduced-rate rules. Twenty-three mutations, all caught. The code blocks of Tasks 4 to 10 show the code before this checkpoint.

**Files:**
- Create: `src/rules/index.mjs`, `src/check.mjs`, `src/format.mjs`
- Test: `test/check.test.mjs`, `test/format.test.mjs`

**Interfaces:**
- Consumes: the eight rules (Tasks 5 to 9); `readFacts` (Task 4); `sortFindings`, `makeFinding`, `Rule`, `Finding` (Tasks 2 and 5); `SOURCES` (Task 2).
- Produces:
  - `RULES: readonly Rule[]` in `src/rules/index.mjs`, in code order
  - `Report`: `{ notice: string | null, findings: Finding[] }` and `NO_FACTS_NOTICE: string` in `src/check.mjs`
  - `check(invoice: InvoiceView, definitions: Definition[]): Report`
  - `formatReport(name: string, report: Report): string` in `src/format.mjs`

- [x] **Step 1: Write the failing test `test/check.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { check, NO_FACTS_NOTICE } from "../src/check.mjs";
import { RULES } from "../src/rules/index.mjs";
import {
  DEFINITIONS,
  line,
  reduced,
  renovationInvoice,
  renovationWith,
} from "../test-helpers/invoice.mjs";

describe("RULES", () => {
  test("lists the eight rules of the spec, in code order", () => {
    assert.deepEqual(
      RULES.map((rule) => rule.code),
      [
        "SCI-REDUCED-RATE-01",
        "SCI-REDUCED-RATE-02",
        "SCI-REDUCED-RATE-03",
        "SCI-REDUCED-RATE-04",
        "SCI-REVERSE-CHARGE-01",
        "SCI-REVERSE-CHARGE-02",
        "SCI-MENTION-01",
        "SCI-DISCOUNT-01",
      ],
    );
  });
});

describe("check", () => {
  test("finds nothing on a qualifying renovation", () => {
    assert.deepEqual(check(renovationInvoice(), DEFINITIONS), { notice: null, findings: [] });
  });

  test("returns warnings before unknowns", () => {
    const invoice = renovationWith({ "customer-kind": "business" }, ["works-started"]);
    assert.deepEqual(
      check(invoice, DEFINITIONS).findings.map((finding) => `${finding.severity} ${finding.code}`),
      ["warn SCI-REDUCED-RATE-03", "unknown SCI-REDUCED-RATE-02"],
    );
  });

  test("without construction facts, runs only the rules that need none, and says so", () => {
    // At 10%, SCI-REDUCED-RATE-04 would ask for construction-work if it ran.
    const report = check({ lines: [line("10000.00", reduced())], discounts: [{}] }, DEFINITIONS);
    assert.equal(report.notice, NO_FACTS_NOTICE);
    assert.deepEqual(
      report.findings.map((finding) => finding.code),
      ["SCI-DISCOUNT-01"],
    );
  });

  test("does not throw on an invoice with nothing in it", () => {
    for (const invoice of [{}, { lines: [] }, { meta: {}, notes: [] }]) {
      assert.deepEqual(check(invoice, DEFINITIONS), { notice: NO_FACTS_NOTICE, findings: [] });
    }
  });
});
```

- [x] **Step 2: Write the failing test `test/format.test.mjs`**

```js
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
```

- [x] **Step 3: Run the tests and watch them fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/check.mjs`, `src/rules/index.mjs` and `src/format.mjs`.

- [x] **Step 4: Implement `src/rules/index.mjs`**

```js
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
```

- [x] **Step 5: Implement `src/check.mjs`**

```js
// @ts-check
import { readFacts } from "./facts.mjs";
import { sortFindings } from "./findings.mjs";
import { RULES } from "./rules/index.mjs";

/**
 * @typedef {import("./definitions.mjs").Definition} Definition
 * @typedef {import("./facts.mjs").InvoiceView} InvoiceView
 * @typedef {import("./findings.mjs").Finding} Finding
 * @typedef {{ notice: string | null, findings: Finding[] }} Report
 */

export const NO_FACTS_NOTICE =
  "No construction facts declared, so only the checks that need no facts were run.";

/**
 * Runs the rules over one built GOBL invoice. It reads the document and never changes it.
 * @param {InvoiceView} invoice
 * @param {Definition[]} definitions
 * @returns {Report}
 */
export function check(invoice, definitions) {
  const facts = readFacts(invoice, definitions);
  const findings = RULES.filter((rule) => facts.declared || !rule.needsFacts).flatMap((rule) =>
    rule.run(invoice, facts),
  );
  return { notice: facts.declared ? null : NO_FACTS_NOTICE, findings: sortFindings(findings) };
}
```

- [x] **Step 6: Implement `src/format.mjs`**

```js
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
```

- [x] **Step 7: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 80`, `# fail 0`.

- [x] **Step 8: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 9: Commit**

```bash
git add src/rules/index.mjs src/check.mjs src/format.mjs test/check.test.mjs test/format.test.mjs docs/superpowers/plans/2026-09-16-spanish-construction-invoices.md
git commit -m "feat: run every rule over an invoice and format the report" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

- [x] **Step 10: Quality checkpoint 2**

Follow "Quality checkpoints" for Tasks 5 to 10. Look in particular at the eight rule files side by side: the same guard or message shape written twice is a sign that a helper belongs in `src/claims.mjs` or `src/facts.mjs`.

---

### Task 11: The `sci-check` command

> **Before starting (noted on 17 Sep 2026).** `main` below only checks `$schema`, and the global constraints say the checker never throws on a document. A file with the invoice `$schema` but not GOBL's shape still makes `check` throw: `readFacts` reads `line.item.meta` without checking `item`, and the mention rule reads `note.text`. Decide with a failing test first: a clear exit code 2 from `main` ("does not look like a built GOBL invoice"), or reads that tolerate the missing parts.

> **Changed while executing (17 Sep 2026).** Decided: exit code 2 from the command. Checked first: 13 of 17 hand-made shapes (a line without `item`, a `null` note, `lines` as an object...) made `check` throw a `TypeError`. Tolerant reads would have been spread over five modules and would have let such a file through as "0 warnings" with exit code 0, and a `try`/`catch` in `main` would have blamed the input for a bug in a rule. So `src/invoice-shape.mjs` exports `shapeProblem(document)`: the first place where the document stops having the shape the checker walks through (the objects and lists it opens, and the note text it reads), such as "$.lines[0].item should be an object", or null. `main` exits with 2 and names that place. A fuzz of 50,000 random documents found none that passed `shapeProblem` and still made `check` throw (a one-off check, not committed). Three more changes, each with its test: `--help` prints the usage and a short description, with exit code 0; an unknown option prints the usage, with exit code 2 (before, `sci-check --jsno` tried to read a file called `--jsno`); and the command reads files with a byte order mark, in UTF-8 or UTF-16, because Windows PowerShell 5.1 on this machine saves `gobl build invoice.json > built.json` as UTF-8 with a BOM, which `JSON.parse` rejects (checked with a real `gobl build`). Nine tests instead of five, so 90 from here, and every later count is four higher. Twenty-three mutations of the new code, all caught. The code blocks below show the plan before execution; the committed files are the reference.

**Files:**
- Create: `src/cli.mjs`, `bin/check.mjs`
- Modify: `package.json` (add `bin` and the `check` script)
- Test: `test/cli.test.mjs`

**Interfaces:**
- Consumes: `check` (Task 10), `formatReport` (Task 10), `loadDefinitions` (Task 3).
- Produces: `main(args: string[]): { code: number, out: string, err: string }` in `src/cli.mjs`; the `sci-check` bin.

- [x] **Step 1: Write the failing test `test/cli.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { main } from "../src/cli.mjs";
import { general, line, renovationWith } from "../test-helpers/invoice.mjs";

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

describe("main", () => {
  test("exits 0 and prints the report when there is nothing to warn about", () => {
    const result = main([write("clean.json", { $schema: INVOICE, ...renovationWith({}) })]);
    assert.equal(result.code, 0);
    assert.match(result.out, /no findings/);
  });

  test("exits 1 when there is a warning, and prints JSON on request", () => {
    const path = write("business.json", {
      $schema: INVOICE,
      ...renovationWith({ "customer-kind": "business" }),
    });
    const result = main([path, "--json"]);
    assert.equal(result.code, 1);
    const codes = JSON.parse(result.out).findings.map(
      (/** @type {{ code: string }} */ finding) => finding.code,
    );
    assert.deepEqual(codes, ["SCI-REDUCED-RATE-03"]);
  });

  test("reads the invoice inside a GOBL envelope", () => {
    const path = write("envelope.json", {
      $schema: "https://gobl.org/draft-0/envelope",
      doc: { $schema: INVOICE, lines: [line("100.00", general())], discounts: [{}] },
    });
    assert.equal(main([path]).code, 1);
  });

  test("exits 2 with a clear message when it cannot do its job", () => {
    assert.equal(main([]).code, 2);
    assert.match(main([]).err, /Usage: sci-check <invoice\.json> \[--json\]/);
    assert.match(main([join(folder, "missing.json")]).err, /Could not read/);
    assert.match(main([write("broken.json", "{ nope")]).err, /Could not read/);
    const message = { $schema: "https://gobl.org/draft-0/note/message" };
    assert.match(main([write("message.json", message)]).err, /is not a GOBL invoice/);
  });

  test("the command passes the exit code and the output through", () => {
    const bin = fileURLToPath(new URL("../bin/check.mjs", import.meta.url));
    const path = write("wired.json", { $schema: INVOICE, ...renovationWith({ "customer-kind": "business" }) });
    const result = spawnSync(process.execPath, [bin, path], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /SCI-REDUCED-RATE-03/);
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/cli.mjs`.

- [x] **Step 3: Implement `src/cli.mjs`**

```js
// @ts-check
import { readFileSync } from "node:fs";
import { check } from "./check.mjs";
import { loadDefinitions } from "./definitions.mjs";
import { formatReport } from "./format.mjs";

const USAGE = "Usage: sci-check <invoice.json> [--json]";
const INVOICE_SCHEMA = "https://gobl.org/draft-0/bill/invoice";
const ENVELOPE_SCHEMA = "https://gobl.org/draft-0/envelope";

/**
 * @param {string} message
 * @returns {{ code: number, out: string, err: string }}
 */
function fail(message) {
  return { code: 2, out: "", err: `${message}\n` };
}

/**
 * Checks one GOBL invoice file. Exit codes: 0 for no warnings, 1 for warnings, 2 when the
 * command cannot do its job.
 * @param {string[]} args
 * @returns {{ code: number, out: string, err: string }}
 */
export function main(args) {
  const asJson = args.includes("--json");
  const files = args.filter((arg) => arg !== "--json");
  if (files.length !== 1) {
    return fail(USAGE);
  }
  const [file] = files;
  /** @type {any} */
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return fail(`Could not read ${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const invoice = parsed?.$schema === ENVELOPE_SCHEMA ? parsed.doc : parsed;
  if (invoice?.$schema !== INVOICE_SCHEMA) {
    return fail(`${file} is not a GOBL invoice: its $schema is not ${INVOICE_SCHEMA}`);
  }
  const report = check(invoice, loadDefinitions());
  const out = asJson ? `${JSON.stringify(report, null, 2)}\n` : formatReport(file, report);
  const code = report.findings.some((finding) => finding.severity === "warn") ? 1 : 0;
  return { code, out, err: "" };
}
```

- [x] **Step 4: Implement `bin/check.mjs`**

```js
#!/usr/bin/env node
// @ts-check
import { main } from "../src/cli.mjs";

const result = main(process.argv.slice(2));
process.stdout.write(result.out);
process.stderr.write(result.err);
process.exitCode = result.code;
```

- [x] **Step 5: Register the command in `package.json`**

Run:
```bash
npm pkg set bin.sci-check=bin/check.mjs
npm pkg set scripts.check="node bin/check.mjs"
```
Expected: `package.json` now has `"bin": { "sci-check": "bin/check.mjs" }` and a `check` script.

- [x] **Step 6: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 90`, `# fail 0`.

- [x] **Step 7: Try it by hand, as a user would**

Run:
```bash
npm run check -- package.json
```
Expected: exit code 2 and `package.json is not a GOBL invoice: its $schema is not https://gobl.org/draft-0/bill/invoice`. The message must make sense to someone who has never read the code; if it does not, fix the wording and the test together.

- [x] **Step 8: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 9: Commit**

```bash
git add src/cli.mjs bin/check.mjs package.json test/cli.test.mjs
git commit -m "feat: add the sci-check command" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 12: The GOBL engine adapter

> **Changed while executing (17 Sep 2026).** Checked against the real programs first: `gobl version` prints `core` v0.505.0, `gobl build -` and `gobl correct - -d` read stdin, `gobl build` prints validation faults as JSON on stderr with exit code 1, `GET https://gobl.dev/v0/` answers `v0.507.0`, and `POST /v0/build` takes `{ data }`. Two changes. `runProcess` now handles errors on the child's stdin: a program that ends without reading all its input raised an uncaught `write EOF` on Windows, which would stop the whole build script (reproduced with `node -e "process.exit(3)"` and 8 MB of input). The exit code and stderr already say what happened. One more test for it, so 96 from here, and every later count is one higher. `createEngine` no longer reads `GOBL_API`: no test, README or spec used it. Step 5 needed more than the plan said, because Go's bin folder is on the PATH now. The command was also run with that folder taken off the PATH, and it still found `cli v0.505.0` through the third candidate. A real `build` and `correct` gave the same payable (11000.00) and kept `meta`, through the CLI engine and, forced, through the API engine. The public API runs a newer core (v0.507.0) than the local CLI (v0.505.0); Task 13 writes the core version into `cases/manifest.json`. Fourteen mutations, all caught. The code blocks below show the plan before execution; the committed files are the reference.

**Files:**
- Create: `src/engine.mjs`
- Test: `test/engine.test.mjs`

**Interfaces:**
- Produces, in `src/engine.mjs`:
  - `API_URL = "https://gobl.dev/v0"`, `MINIMUM_CORE = "v0.505.0"`
  - `Engine`: `{ name: "cli" | "api", version: string, build: (doc: object) => Promise<object>, correct: (doc: object, options: object) => Promise<object> }`
  - `Run`: `(command: string, args: string[], input: string) => Promise<{ code: number | null, stdout: string, stderr: string }>`
  - `Http`: `(url: string, body?: string) => Promise<{ status: number, text: string }>` (GET without a body, JSON POST with one)
  - `isAtLeast(version: string, minimum: string): boolean`
  - `parseCliVersion(text: string): string`
  - `cliCandidates(env: Record<string, string | undefined>, platform: string): string[]`
  - `createEngine(options?: { env?, platform?, run?: Run, http?: Http, log?: (line: string) => void }): Promise<Engine>`

The adapter talks to real programs, so its tests inject a fake `run` and a fake `http`. The real CLI and the real API are exercised in Task 14, when the cases are built.

- [x] **Step 1: Write the failing test `test/engine.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import {
  API_URL,
  cliCandidates,
  createEngine,
  isAtLeast,
  parseCliVersion,
} from "../src/engine.mjs";

/**
 * A fake process runner that answers from a table keyed by "command first-argument".
 * Anything not in the table behaves like a program that is not installed.
 * @param {Record<string, { code: number, stdout?: string, stderr?: string }>} answers
 * @param {{ command: string, args: string[], input: string }[]} [calls]
 * @returns {import("../src/engine.mjs").Run}
 */
function fakeRun(answers, calls = []) {
  return async (command, args, input) => {
    calls.push({ command, args, input });
    const answer = answers[`${command} ${args[0]}`];
    if (!answer) {
      throw new Error(`spawn ${command} ENOENT`);
    }
    return { code: answer.code, stdout: answer.stdout ?? "", stderr: answer.stderr ?? "" };
  };
}

/** @type {import("../src/engine.mjs").Http} */
async function fakeApi(url, body) {
  if (url.endsWith("/")) {
    return { status: 200, text: '{"gobl":"Welcome","version":"v0.505.0"}' };
  }
  return { status: 200, text: JSON.stringify({ path: url.slice(API_URL.length), sent: JSON.parse(body ?? "null") }) };
}

describe("versions", () => {
  test("compares GOBL versions and reads both CLI version formats", () => {
    assert.equal(isAtLeast("v0.505.0", "v0.505.0"), true);
    assert.equal(isAtLeast("v0.507.1", "v0.505.0"), true);
    assert.equal(isAtLeast("v0.82.0", "v0.505.0"), false);
    assert.equal(isAtLeast("dev", "v0.505.0"), false);
    assert.equal(parseCliVersion('{"version":"v0.505.2","core":"v0.505.0"}'), "v0.505.0");
    assert.equal(parseCliVersion('{"version":"dev","gobl":"v0.82.0"}'), "v0.82.0");
  });
});

describe("cliCandidates", () => {
  test("tries GOBL_CLI first, then the PATH, then Go's bin folder", () => {
    assert.deepEqual(cliCandidates({ GOBL_CLI: "C:/tools/gobl.exe", GOPATH: "C:/go-work" }, "win32"), [
      "C:/tools/gobl.exe",
      "gobl",
      join("C:/go-work", "bin", "gobl.exe"),
    ]);
  });
});

describe("createEngine", () => {
  test("uses a local CLI with a recent core and sends documents on stdin", async () => {
    /** @type {{ command: string, args: string[], input: string }[]} */
    const calls = [];
    const run = fakeRun(
      {
        "gobl version": { code: 0, stdout: '{"version":"v0.505.2","core":"v0.505.0"}' },
        "gobl build": { code: 0, stdout: '{"built":true}' },
        "gobl correct": { code: 0, stdout: '{"type":"credit-note"}' },
      },
      calls,
    );
    const engine = await createEngine({ env: {}, platform: "linux", run });
    assert.equal(engine.name, "cli");
    assert.equal(engine.version, "v0.505.0");
    assert.deepEqual(await engine.build({ a: 1 }), { built: true });
    assert.deepEqual(await engine.correct({ a: 1 }, { type: "credit-note" }), { type: "credit-note" });
    assert.deepEqual(calls.slice(1), [
      { command: "gobl", args: ["build", "-"], input: '{"a":1}' },
      { command: "gobl", args: ["correct", "-", "-d", '{"type":"credit-note"}'], input: '{"a":1}' },
    ]);
  });

  test("skips a CLI older than the minimum core and falls back to the API", async () => {
    /** @type {string[]} */
    const logged = [];
    const run = fakeRun({ "gobl version": { code: 0, stdout: '{"version":"dev","gobl":"v0.82.0"}' } });
    const engine = await createEngine({
      env: {},
      platform: "linux",
      run,
      http: fakeApi,
      log: (line) => logged.push(line),
    });
    assert.equal(engine.name, "api");
    assert.equal(engine.version, "v0.505.0");
    assert.deepEqual(await engine.correct({ a: 1 }, { type: "credit-note" }), {
      path: "/correct",
      sent: { data: { a: 1 }, options: { type: "credit-note" } },
    });
    assert.deepEqual(logged, ["Skipping gobl: GOBL core v0.82.0 is older than v0.505.0."]);
  });

  test("reports failures with what the engine said", async () => {
    const run = fakeRun({
      "gobl version": { code: 0, stdout: '{"core":"v0.505.0"}' },
      "gobl build": { code: 1, stderr: "validation: code is required\n" },
    });
    const cli = await createEngine({ env: {}, platform: "linux", run });
    await assert.rejects(cli.build({}), /gobl build failed: validation: code is required/);

    /** @type {import("../src/engine.mjs").Http} */
    const rejecting = async (url, body) =>
      body === undefined ? fakeApi(url) : { status: 422, text: '{"key":"validation"}' };
    const api = await createEngine({ env: {}, platform: "linux", run: fakeRun({}), http: rejecting });
    await assert.rejects(api.build({}), /GOBL API \/build answered 422/);
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/engine.mjs`.

- [x] **Step 3: Implement `src/engine.mjs`**

```js
// @ts-check
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

export const API_URL = "https://gobl.dev/v0";

/** The oldest GOBL core that gives per-rate totals and VeriFactu extensions (checked 16 Sep 2026). */
export const MINIMUM_CORE = "v0.505.0";

/**
 * @typedef {object} Engine
 * @property {"cli" | "api"} name
 * @property {string} version the GOBL core version, for example "v0.505.0"
 * @property {(doc: object) => Promise<object>} build
 * @property {(doc: object, options: object) => Promise<object>} correct
 */

/**
 * @typedef {(command: string, args: string[], input: string) => Promise<{ code: number | null, stdout: string, stderr: string }>} Run
 * @typedef {(url: string, body?: string) => Promise<{ status: number, text: string }>} Http
 */

/** @type {Run} */
export function runProcess(command, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(input);
  });
}

/** @type {Http} */
export async function httpRequest(url, body) {
  const init =
    body === undefined
      ? undefined
      : { method: "POST", headers: { "Content-Type": "application/json" }, body };
  const response = await fetch(url, init);
  return { status: response.status, text: await response.text() };
}

/**
 * @param {string} version such as "v0.505.0"
 * @returns {number[]} major, minor and patch, or an empty array
 */
function versionParts(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(version);
  return match ? match.slice(1).map(Number) : [];
}

/**
 * @param {string} version
 * @param {string} minimum
 * @returns {boolean} whether `version` is `minimum` or newer
 */
export function isAtLeast(version, minimum) {
  const have = versionParts(version);
  const need = versionParts(minimum);
  if (have.length !== 3 || need.length !== 3) {
    return false;
  }
  for (let i = 0; i < 3; i += 1) {
    if (have[i] !== need[i]) {
      return have[i] > need[i];
    }
  }
  return true;
}

/**
 * Reads the output of `gobl version`. The current CLI prints `core`; the deprecated one printed `gobl`.
 * @param {string} text
 * @returns {string}
 */
export function parseCliVersion(text) {
  const parsed = JSON.parse(text);
  return String(parsed.core ?? parsed.gobl ?? "");
}

/**
 * Where to look for the GOBL CLI, in order: GOBL_CLI, the PATH, then Go's bin folder.
 * @param {Record<string, string | undefined>} env
 * @param {string} platform
 * @returns {string[]}
 */
export function cliCandidates(env, platform) {
  /** @type {string[]} */
  const candidates = [];
  if (env.GOBL_CLI) {
    candidates.push(env.GOBL_CLI);
  }
  const executable = platform === "win32" ? "gobl.exe" : "gobl";
  candidates.push("gobl", join(env.GOPATH ?? join(homedir(), "go"), "bin", executable));
  return candidates;
}

/**
 * @param {string} cli
 * @param {string} version
 * @param {Run} run
 * @returns {Engine}
 */
function cliEngine(cli, version, run) {
  /**
   * @param {string[]} args
   * @param {object} doc
   */
  async function call(args, doc) {
    const result = await run(cli, args, JSON.stringify(doc));
    if (result.code !== 0) {
      throw new Error(`gobl ${args[0]} failed: ${result.stderr.trim()}`);
    }
    return JSON.parse(result.stdout);
  }
  return {
    name: "cli",
    version,
    build: (doc) => call(["build", "-"], doc),
    correct: (doc, options) => call(["correct", "-", "-d", JSON.stringify(options)], doc),
  };
}

/**
 * @param {string} base
 * @param {Http} http
 * @returns {Promise<Engine>}
 */
async function apiEngine(base, http) {
  /**
   * @param {string} path
   * @param {string} [body]
   */
  async function call(path, body) {
    const response = await http(`${base}${path}`, body);
    if (response.status !== 200) {
      throw new Error(`GOBL API ${path} answered ${response.status}: ${response.text.slice(0, 300)}`);
    }
    return JSON.parse(response.text);
  }
  const about = await call("/");
  return {
    name: "api",
    version: String(about.version),
    build: (doc) => call("/build", JSON.stringify({ data: doc })),
    correct: (doc, options) => call("/correct", JSON.stringify({ data: doc, options })),
  };
}

/**
 * The first GOBL CLI that answers with a recent enough core, otherwise the public API.
 * @param {{ env?: Record<string, string | undefined>, platform?: string, run?: Run, http?: Http, log?: (line: string) => void }} [options]
 * @returns {Promise<Engine>}
 */
export async function createEngine({
  env = process.env,
  platform = process.platform,
  run = runProcess,
  http = httpRequest,
  log = console.warn,
} = {}) {
  for (const cli of cliCandidates(env, platform)) {
    try {
      const probe = await run(cli, ["version"], "");
      if (probe.code !== 0) {
        continue;
      }
      const version = parseCliVersion(probe.stdout);
      if (isAtLeast(version, MINIMUM_CORE)) {
        return cliEngine(cli, version, run);
      }
      log(`Skipping ${cli}: GOBL core ${version} is older than ${MINIMUM_CORE}.`);
    } catch {
      // Not installed here, or not a GOBL CLI: try the next place.
    }
  }
  return apiEngine(env.GOBL_API ?? API_URL, http);
}
```

- [x] **Step 4: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 96`, `# fail 0`.

- [x] **Step 5: Check the adapter against the real CLI, once, by hand**

Run:
```bash
node -e "import('./src/engine.mjs').then(async (m) => { const e = await m.createEngine(); console.log(e.name, e.version); })"
```
Expected on this machine: `cli v0.505.0` (the CLI installed on 16 Sep 2026 lives in Go's bin folder, which is not on the PATH, so this also proves the third candidate works).

- [x] **Step 6: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 7: Commit**

```bash
git add src/engine.mjs test/engine.test.mjs
git commit -m "feat: talk to GOBL through the local CLI or the public API" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 13: Building the case folders

> **Changed while executing (17 Sep 2026).** Two changes, and the test count stays at 99. `cases/manifest.json` records the engine as well as the core, `{ "engine": "cli", "gobl": "v0.505.0" }`, because the spec says the build records which engine and which GOBL version produced the outputs, and the API (core v0.507.0) and the CLI (core v0.505.0) are not on the same version. Task 14's manifest test and its expected output now check both. The comment on `buildCase` said `correct` drops `meta` and gives a random uuid. Checked with the CLI and the API: `correct` gives today's date and no uuid or code, and both kept `meta`. The comment and the global constraint now say what was checked. Six mutations of `src/cases.mjs`, all caught. The code blocks below show the plan before execution; the committed files are the reference.

**Files:**
- Create: `src/cases.mjs`, `scripts/build-cases.mjs`
- Modify: `package.json` (add the `build:cases` script)
- Test: `test/cases-build.test.mjs`

**Interfaces:**
- Consumes: `Engine`, `createEngine` (Task 12).
- Produces, in `src/cases.mjs`:
  - `toJson(value: unknown): string` (two-space JSON plus a final newline)
  - `listCases(casesDir: string): string[]` (case folders, sorted)
  - `buildCase(folder: string, engine: Engine): Promise<object>` (writes `built.json`)
- Correction cases have `correction.json` shaped `{ "options": { ... }, "document": { ... } }`: `options` go to `correct`, then the fields in `document` replace what `correct` produced, then the result is built again.

- [x] **Step 1: Write the failing test `test/cases-build.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { buildCase, listCases, toJson } from "../src/cases.mjs";

const root = mkdtempSync(join(tmpdir(), "sci-cases-"));
after(() => rmSync(root, { recursive: true, force: true }));

/**
 * @param {string} name
 * @param {Record<string, unknown>} files file name to JSON content
 * @returns {string} the folder
 */
function caseFolder(name, files) {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  for (const [file, value] of Object.entries(files)) {
    writeFileSync(join(folder, file), toJson(value));
  }
  return folder;
}

/**
 * An engine that records what it is asked to do.
 * @param {string[]} calls
 * @returns {import("../src/engine.mjs").Engine}
 */
function recordingEngine(calls) {
  return {
    name: "cli",
    version: "v0.505.0",
    build: async (doc) => {
      calls.push(`build ${JSON.stringify(doc)}`);
      return { ...doc, built: true };
    },
    correct: async (doc, options) => {
      calls.push(`correct ${JSON.stringify(options)}`);
      return { type: "corrective", preceding: [{ from: doc }] };
    },
  };
}

describe("buildCase", () => {
  test("builds a plain case and writes built.json as two-space JSON with a final newline", async () => {
    const folder = caseFolder("plain", { "invoice.json": { code: "1" } });
    /** @type {string[]} */
    const calls = [];
    assert.deepEqual(await buildCase(folder, recordingEngine(calls)), { code: "1", built: true });
    assert.deepEqual(calls, ['build {"code":"1"}']);
    assert.equal(
      readFileSync(join(folder, "built.json"), "utf8"),
      '{\n  "code": "1",\n  "built": true\n}\n',
    );
  });

  test("a correction case builds, corrects, restores the given fields and builds again", async () => {
    const folder = caseFolder("correction", {
      "invoice.json": { code: "1" },
      "correction.json": {
        options: { type: "corrective" },
        document: { code: "R1", meta: { a: "b" } },
      },
    });
    /** @type {string[]} */
    const calls = [];
    const built = await buildCase(folder, recordingEngine(calls));
    assert.deepEqual(calls, [
      'build {"code":"1"}',
      'correct {"type":"corrective"}',
      'build {"type":"corrective","preceding":[{"from":{"code":"1","built":true}}],"code":"R1","meta":{"a":"b"}}',
    ]);
    assert.deepEqual(built, {
      type: "corrective",
      preceding: [{ from: { code: "1", built: true } }],
      code: "R1",
      meta: { a: "b" },
      built: true,
    });
  });
});

describe("listCases", () => {
  test("lists only the case folders, sorted", () => {
    const casesDir = mkdtempSync(join(root, "listing-"));
    mkdirSync(join(casesDir, "b-case"));
    mkdirSync(join(casesDir, "a-case"));
    writeFileSync(join(casesDir, "manifest.json"), "{}\n");
    assert.deepEqual(listCases(casesDir), [join(casesDir, "a-case"), join(casesDir, "b-case")]);
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `Cannot find module` for `src/cases.mjs`.

- [x] **Step 3: Implement `src/cases.mjs`**

```js
// @ts-check
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** @typedef {import("./engine.mjs").Engine} Engine */

/**
 * @param {unknown} value
 * @returns {string} JSON with two-space indentation and a final newline
 */
export function toJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * The case folders inside `casesDir`, sorted by name.
 * @param {string} casesDir
 * @returns {string[]}
 */
export function listCases(casesDir) {
  return readdirSync(casesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(casesDir, entry.name))
    .sort();
}

/**
 * Builds one case folder with `engine` and writes `built.json`.
 *
 * A correction case also has `correction.json` with `options` and `document`. The built invoice
 * goes through `correct` with `options`; the fields in `document` then replace what `correct`
 * produced, because `correct` drops the invoice's `meta` and gives the new document a random
 * uuid and no code; and the result is built again.
 * @param {string} folder
 * @param {Engine} engine
 * @returns {Promise<object>} the built document
 */
export async function buildCase(folder, engine) {
  let built = await engine.build(readJson(join(folder, "invoice.json")));
  const correctionPath = join(folder, "correction.json");
  if (existsSync(correctionPath)) {
    const { options, document = {} } = readJson(correctionPath);
    const corrected = await engine.correct(built, options);
    built = await engine.build({ ...corrected, ...document });
  }
  writeFileSync(join(folder, "built.json"), toJson(built));
  return built;
}
```

- [x] **Step 4: Implement `scripts/build-cases.mjs`**

```js
#!/usr/bin/env node
// @ts-check
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCase, listCases, toJson } from "../src/cases.mjs";
import { createEngine } from "../src/engine.mjs";

const casesDir = fileURLToPath(new URL("../cases/", import.meta.url));
const engine = await createEngine();
console.log(`Building the cases with the GOBL ${engine.name} (core ${engine.version}).`);
for (const folder of listCases(casesDir)) {
  await buildCase(folder, engine);
  console.log(`  ${basename(folder)}`);
}
writeFileSync(new URL("../cases/manifest.json", import.meta.url), toJson({ gobl: engine.version }));
```

- [x] **Step 5: Register the script**

Run: `npm pkg set scripts.build:cases="node scripts/build-cases.mjs"`
Expected: `package.json` has a `build:cases` script.

- [x] **Step 6: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 99`, `# fail 0`.

- [x] **Step 7: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors.

- [x] **Step 8: Commit**

```bash
git add src/cases.mjs scripts/build-cases.mjs package.json test/cases-build.test.mjs
git commit -m "feat: build case folders, including corrections, with any engine" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 14: The seven cases

> **Changed while executing (21 Sep 2026).** Every number of step 11 and every finding of step 13 came out as planned, and 12 mutations of the checker and of the case files each broke the test they should. The notes of step 14 changed where the plan's text did not match what was checked that day, so the `notes.md` files in `cases/` are the reference and the blocks below are the first draft. `correct` keeps the invoice's `meta`, and neither `correct` nor `build` gives the new document a uuid (the draft said `meta` was dropped and the uuid was random). A VeriFactu record has no lines: gobl.verifactu writes one tax entry per rate from `totals.taxes`, and none of its 26 source files reads `meta` (last commit 9 Sep 2026), so `renovation-10` says that instead of "two lines at 10%". The checklist is not the last section of the post-mortem. The subcontract note no longer says "I did not find it" about a search Jakub did not make himself. Every legal citation links to its article, as Jakub asked on 16 Sep 2026. The corrective and credit-note cases also cite RD 1619/2012, art. 15.2, which makes a corrective invoice compulsory when the VAT charged was wrong or the base changes (checked in the BOE, version in force since 1 Jan 2018; `#a15` opens "Artículo 15."), because a section called "The law" cited only the AEAT's FAQ. The FAQ link was checked too: its PDF was last modified on 10 Dec 2025, so version 1.3 is still the current one. In `two-rates`, "When I added one rate per line" became "When I added a rate column to the lines": the post-mortem says the columns existed but the code never used them. On 21 Sep 2026 Jakub asked to shorten what was left and to decide such things without him, so that version stays. For the same reason, checkpoint 3 ran `npm run verify` (108 tests on Node 22 and 24) and left its review and `simplify` pass to the final review of Task 16, which covers all the code. Step 11 ran the same expressions from a script file instead of `node -e`.

**Files:**
- Create, for each case: `cases/<case>/invoice.json`, `cases/<case>/findings.json`, `cases/<case>/notes.md`
- Create: `cases/corrective-rate-fix/correction.json`, `cases/credit-note/correction.json`
- Generated: `cases/<case>/built.json`, `cases/manifest.json`
- Test: `test/cases.test.mjs`

**Interfaces:**
- Consumes: `listCases`, `buildCase` (Task 13); `createEngine` (Task 12); `check` (Task 10); `loadDefinitions` (Task 3).
- `findings.json` holds what the test compares: `{ "notice": boolean, "findings": [{ "code", "severity", "paths" }] }`. Messages and sources are covered by the rule tests, so wording changes do not touch the cases.

All parties use the sample tax IDs from GOBL's own examples and tests; every name is invented.

- [x] **Step 1: Write the failing test `test/cases.test.mjs`**

```js
// @ts-check
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { listCases } from "../src/cases.mjs";
import { check } from "../src/check.mjs";
import { loadDefinitions } from "../src/definitions.mjs";

const casesDir = fileURLToPath(new URL("../cases/", import.meta.url));
const definitions = loadDefinitions();

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("the case pack", () => {
  test("has the seven cases of the spec", () => {
    assert.deepEqual(
      listCases(casesDir).map((folder) => basename(folder)),
      [
        "corrective-rate-fix",
        "credit-note",
        "general-discount",
        "materials-over-40",
        "renovation-10",
        "subcontract-reverse-charge",
        "two-rates",
      ],
    );
  });

  for (const folder of listCases(casesDir)) {
    test(`${basename(folder)}: its files are there and the checker finds what is expected`, () => {
      for (const file of ["invoice.json", "built.json", "findings.json", "notes.md"]) {
        assert.ok(existsSync(join(folder, file)), `${basename(folder)} has no ${file}`);
      }
      const report = check(readJson(join(folder, "built.json")), definitions);
      assert.deepEqual(
        {
          notice: report.notice !== null,
          findings: report.findings.map(({ code, severity, paths }) => ({ code, severity, paths })),
        },
        readJson(join(folder, "findings.json")),
      );
    });
  }

  test("records the GOBL engine and core the cases were built with", () => {
    const manifest = readJson(join(casesDir, "manifest.json"));
    assert.match(manifest.engine, /^(cli|api)$/);
    assert.match(manifest.gobl, /^v\d+\.\d+\.\d+$/);
  });
});
```

- [x] **Step 2: Run the test and watch it fail**

Run: `npm test`
Expected: FAIL, `ENOENT` for the `cases` folder.

- [x] **Step 3: Create `cases/renovation-10/invoice.json`**

```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c01",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "OBRA-2026",
  "code": "0014",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Cliente Particular Ejemplo", "tax_id": { "country": "ES", "code": "54387763P" } },
  "meta": {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Mano de obra: reforma de cocina y baño",
        "price": "6000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    },
    {
      "quantity": "1",
      "item": {
        "name": "Materiales: azulejos, sanitarios y grifería",
        "price": "4000.00",
        "meta": { "construction-cost": "materials", "materials-cost": "3200.00" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    }
  ]
}
```

- [x] **Step 4: Create `cases/materials-over-40/invoice.json`**

```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c02",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "OBRA-2026",
  "code": "0015",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Cliente Particular Ejemplo", "tax_id": { "country": "ES", "code": "54387763P" } },
  "meta": {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Mano de obra: reforma de cocina",
        "price": "5000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    },
    {
      "quantity": "1",
      "item": {
        "name": "Materiales: muebles de cocina y encimera",
        "price": "5000.00",
        "meta": { "construction-cost": "materials", "materials-cost": "4600.00" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    }
  ]
}
```

- [x] **Step 5: Create `cases/two-rates/invoice.json`**

```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c03",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "OBRA-2026",
  "code": "0016",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Cliente Particular Ejemplo", "tax_id": { "country": "ES", "code": "54387763P" } },
  "meta": {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Mano de obra: cambio de bañera por plato de ducha",
        "price": "1000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    },
    {
      "quantity": "1",
      "item": {
        "name": "Lavadora",
        "price": "500.00",
        "meta": { "construction-operation": "appliance-sale" }
      },
      "taxes": [{ "cat": "VAT", "rate": "general" }]
    }
  ]
}
```

- [x] **Step 6: Create `cases/subcontract-reverse-charge/invoice.json`**

```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c04",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "ESTR-2026",
  "code": "0021",
  "supplier": { "name": "Estructuras Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Constructora Ejemplo SA", "tax_id": { "country": "ES", "code": "A58818501" } },
  "meta": {
    "construction-work": "construction",
    "customer-kind": "business",
    "customer-role": "main-contractor"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Estructura de hormigón, fase 2 del edificio de viviendas",
        "price": "18000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "key": "reverse-charge" }]
    }
  ]
}
```

- [x] **Step 7: Create `cases/corrective-rate-fix/invoice.json` and `correction.json`**

`invoice.json` (the invoice that went out at 10% by mistake):
```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c05",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "OBRA-2026",
  "code": "0017",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Cliente Particular Ejemplo", "tax_id": { "country": "ES", "code": "54387763P" } },
  "meta": {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Mano de obra: reforma de cocina",
        "price": "5000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    },
    {
      "quantity": "1",
      "item": {
        "name": "Materiales: muebles de cocina y encimera",
        "price": "5000.00",
        "meta": { "construction-cost": "materials", "materials-cost": "4600.00" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    }
  ]
}
```

`correction.json`:
```json
{
  "options": {
    "type": "corrective",
    "copy_tax": true,
    "issue_date": "2026-09-16",
    "series": "OBRA-2026-R",
    "reason": "El tipo de IVA aplicado (10 %) no correspondía: el coste de los materiales supera el 40 % de la base."
  },
  "document": {
    "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c06",
    "code": "0001",
    "meta": {
      "construction-work": "renovation",
      "customer-kind": "private-individual",
      "dwelling-use": "private",
      "dwelling-finished": "2004-05-01",
      "works-started": "2026-06-01"
    },
    "lines": [
      {
        "quantity": "1",
        "item": {
          "name": "Mano de obra: reforma de cocina",
          "price": "5000.00",
          "meta": { "construction-cost": "labour" }
        },
        "taxes": [{ "cat": "VAT", "rate": "general" }]
      },
      {
        "quantity": "1",
        "item": {
          "name": "Materiales: muebles de cocina y encimera",
          "price": "5000.00",
          "meta": { "construction-cost": "materials", "materials-cost": "4600.00" }
        },
        "taxes": [{ "cat": "VAT", "rate": "general" }]
      }
    ]
  }
}
```

- [x] **Step 8: Create `cases/credit-note/invoice.json` and `correction.json`**

`invoice.json`:
```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c07",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "OBRA-2026",
  "code": "0018",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Cliente Particular Ejemplo", "tax_id": { "country": "ES", "code": "54387763P" } },
  "meta": {
    "construction-work": "renovation",
    "customer-kind": "private-individual",
    "dwelling-use": "private",
    "dwelling-finished": "2004-05-01",
    "works-started": "2026-06-01"
  },
  "lines": [
    {
      "quantity": "1",
      "item": {
        "name": "Mano de obra: reforma de salón y pintura",
        "price": "6000.00",
        "meta": { "construction-cost": "labour" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    },
    {
      "quantity": "1",
      "item": {
        "name": "Materiales: parqué y pintura",
        "price": "4000.00",
        "meta": { "construction-cost": "materials", "materials-cost": "3200.00" }
      },
      "taxes": [{ "cat": "VAT", "rate": "reduced" }]
    }
  ]
}
```

`correction.json`:
```json
{
  "options": {
    "type": "credit-note",
    "issue_date": "2026-09-20",
    "series": "OBRA-2026-A",
    "reason": "Trabajos de pintura no ejecutados."
  },
  "document": {
    "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c08",
    "code": "0001",
    "meta": {
      "construction-work": "renovation",
      "customer-kind": "private-individual",
      "dwelling-use": "private",
      "dwelling-finished": "2004-05-01",
      "works-started": "2026-06-01"
    },
    "lines": [
      {
        "quantity": "1",
        "item": {
          "name": "Mano de obra: pintura no ejecutada",
          "price": "800.00",
          "meta": { "construction-cost": "labour" }
        },
        "taxes": [{ "cat": "VAT", "rate": "reduced" }]
      }
    ]
  }
}
```

- [x] **Step 9: Create `cases/general-discount/invoice.json`**

```json
{
  "$schema": "https://gobl.org/draft-0/bill/invoice",
  "$addons": ["es-verifactu-v1"],
  "uuid": "8d1b2c3a-4e5f-4a6b-8c7d-9e0f1a2b3c09",
  "currency": "EUR",
  "issue_date": "2026-09-01",
  "series": "MANT-2026",
  "code": "0031",
  "supplier": { "name": "Reformas Ejemplo SL", "tax_id": { "country": "ES", "code": "B98602642" } },
  "customer": { "name": "Oficinas Ejemplo SA", "tax_id": { "country": "ES", "code": "A58818501" } },
  "lines": [
    {
      "quantity": "1",
      "item": { "name": "Mantenimiento de instalaciones (septiembre)", "price": "10000.00" },
      "taxes": [{ "cat": "VAT", "rate": "general" }]
    }
  ],
  "discounts": [{ "percent": "5%", "reason": "Descuento comercial pactado" }]
}
```

- [x] **Step 10: Build the cases with the real engine**

Run: `npm run build:cases`
Expected:
```
Building the cases with the GOBL cli (core v0.505.0).
  corrective-rate-fix
  credit-note
  general-discount
  materials-over-40
  renovation-10
  subcontract-reverse-charge
  two-rates
```
and `cases/manifest.json` containing `{ "engine": "cli", "gobl": "v0.505.0" }`. If a case fails, read GOBL's message: it names the field. Fix the case, not the builder.

- [x] **Step 11: Check the numbers GOBL produced**

Run:
```bash
node -e "const fs=require('fs');const r=(c)=>JSON.parse(fs.readFileSync('cases/'+c+'/built.json','utf8'));const s=r('subcontract-reverse-charge');const c=r('corrective-rate-fix');const n=r('credit-note');const g=r('general-discount');console.log('two-rates',r('two-rates').totals.tax);console.log('general-discount',g.totals.total,g.totals.tax);console.log('subcontract',s.totals.tax,s.totals.taxes.categories[0].rates[0].ext['es-verifactu-op-class']);console.log('corrective',c.type,c.preceding[0].tax.categories[0].rates[0].percent,c.totals.tax,c.meta['construction-work']);console.log('credit-note',n.type,n.preceding[0].code,n.totals.tax,n.meta['construction-work']);"
```
Expected:
```
two-rates 205.00
general-discount 9500.00 2100.00
subcontract 0.00 S2
corrective corrective 10.0% 2100.00 renovation
credit-note credit-note 0018 80.00 renovation
```

Then confirm that declaring the discount's tax fixes the VAT, as `notes.md` will say:
```bash
node -e "import('./src/engine.mjs').then(async (m) => { const fs = await import('node:fs'); const doc = JSON.parse(fs.readFileSync('cases/general-discount/invoice.json', 'utf8')); doc.discounts[0].taxes = [{ cat: 'VAT', rate: 'general' }]; const built = await (await m.createEngine()).build(doc); console.log(built.totals.tax); })"
```
Expected: `1995.00`. If any number differs, stop: the notes below would be wrong.

- [x] **Step 12: Prove that building is reproducible**

Run:
```bash
git add cases
npm run build:cases
git diff --exit-code -- cases
```
Expected: the build output again, then no diff and exit code 0. A diff means something in the output is not fixed (a uuid, a date or a code): fix the case and repeat.

- [x] **Step 13: Create the seven `findings.json` files**

`cases/renovation-10/findings.json`, `cases/two-rates/findings.json`, `cases/corrective-rate-fix/findings.json` and `cases/credit-note/findings.json`:
```json
{ "notice": false, "findings": [] }
```

`cases/materials-over-40/findings.json`:
```json
{
  "notice": false,
  "findings": [
    { "code": "SCI-REDUCED-RATE-01", "severity": "warn", "paths": ["$.lines[1].item.meta.materials-cost"] }
  ]
}
```

`cases/subcontract-reverse-charge/findings.json`:
```json
{
  "notice": false,
  "findings": [{ "code": "SCI-MENTION-01", "severity": "unknown", "paths": ["$.notes"] }]
}
```

`cases/general-discount/findings.json`:
```json
{
  "notice": true,
  "findings": [{ "code": "SCI-DISCOUNT-01", "severity": "warn", "paths": ["$.discounts[0]"] }]
}
```

- [x] **Step 14: Create the seven `notes.md` files**

Each note says only what is verified or what Jakub's post-mortem says. The section about his own module appears only where the post-mortem supports it. Task 15 passes these notes through the `humanizer` skill together with the README.

`cases/renovation-10/notes.md`:
```markdown
# Renovation at the reduced rate

A kitchen and bathroom renovation in a flat finished in 2004, for a private customer who lives in it. Labour is 6,000.00 and the materials are invoiced at 4,000.00. They cost the contractor 3,200.00, which is 32% of the base.

**The law.** Ley 37/1992, art. 91.Uno.2.10º, lets the renovation of a dwelling go at 10% when three conditions hold together: the customer is an individual who does not act as a business and uses the dwelling privately, or a community of owners; the dwelling was finished at least two years before the works started; and the materials the contractor supplies cost no more than 40% of the base.

**What VeriFactu receives.** Two lines at 10%, operation class S1. Nothing about the three conditions: the invoice does not carry them, so the record does not either.

**What my module got wrong.** I had hardcoded VAT at 21%. A real job showed me that the rate depends on how the quotation splits labour and materials, so it is only known once the quotation is written.

**The checker says** nothing. The facts are declared and they support the rate.
```

`cases/materials-over-40/notes.md`:
```markdown
# Too many materials for the reduced rate

The same kind of job, but the materials cost 4,600.00 of a 10,000.00 base, which is 46%. They are invoiced at 5,000.00; the law looks at what they cost.

**The law.** Condition c) of art. 91.Uno.2.10º: the materials must cost no more than 40% of the base. Above that, the work goes at 21%.

**What VeriFactu receives.** The same record as a correct invoice at 10%. Neither VeriFactu nor GOBL can tell the difference, so both accept it.

**The checker says** `SCI-REDUCED-RATE-01`, a warning. Without `materials-cost` it would not guess: it would say it cannot check the limit and show the invoiced share, 50%, instead.
```

`cases/two-rates/notes.md`:
```markdown
# Two VAT rates on one invoice

Renovation labour at 10% (1,000.00) and a washing machine sold on the same invoice at 21% (500.00). The washing machine is not part of the renovation, so its line carries `construction-operation: appliance-sale` and stays out of the 40% check.

**The law.** Real Decreto 1619/2012 asks for the rate or rates applied (art. 6.1.g) and, when an invoice mixes rates, for the base of each rate shown separately (art. 6.2.c).

**What GOBL does.** It breaks the tax down by rate: 100.00 at 10% and 105.00 at 21%, 205.00 of VAT in all.

**What my module got wrong.** When I added one rate per line, a test with these same two lines stored 315.00 of VAT instead of 205.00. The validation dropped the new fields without an error, and the routes still used the old function.

**The checker says** nothing. This case shows what GOBL already gets right.
```

`cases/subcontract-reverse-charge/notes.md`:
```markdown
# A subcontractor under reverse charge

A subcontractor invoices the main contractor 18,000.00 for the concrete structure of a new block of flats. No VAT is charged: the main contractor accounts for it.

**The law.** Ley 37/1992, art. 84.Uno.2º.f, moves the VAT to the customer for works of urbanisation, construction or rehabilitation of buildings contracted between the developer and the contractor, and also when the customer is the main contractor or another subcontractor. Real Decreto 1619/2012, art. 6.1.m, asks for the mention "inversión del sujeto pasivo" on the invoice.

**What VeriFactu receives.** Operation class S2 and a quota of zero. GOBL sets both from the `reverse-charge` key on the line, and it does not check where the customer is, so this domestic case works.

**What my module got wrong.** A boolean, `aplica_iva`, recorded whether VAT applied but not why. It could not tell reverse charge from an exemption, so it could not print the mention. A test request marked as reverse charge stored 210.00 of VAT instead of zero.

**The checker says** `SCI-MENTION-01`, as unknown. GOBL does not add the mention when it builds a document, and I did not find it in the sources of gobl.verifactu or gobl.html either, so whatever prints the invoice has to add it.
```

`cases/corrective-rate-fix/notes.md`:
```markdown
# Correcting a 10% that should have been 21%

The invoice in `invoice.json` went out at 10%, but its materials cost 46% of the base. `correction.json` replaces it with a corrective invoice at 21%. The invoice before the correction is the same as the `materials-over-40` case.

**The law.** An issued invoice cannot just be edited. The AEAT's developer FAQ for VeriFactu (version 1.3, 4 December 2025, clarification 17) uses this very mistake as its example: the record is accepted, the wrong rate stays on it, and only a corrective invoice fixes it.

**What GOBL does.** It rejects a corrective invoice without the tax data of the original (`GOBL-ES-VERIFACTU-BILL-INVOICE-03`). The `correct` operation with `copy_tax: true` copies the original totals, the wrong 10% included, into `preceding`. The new lines then go at 21%.

**Worth knowing.** `correct` keeps the facts on the lines but drops the invoice's `meta`, gives the new document a random uuid and leaves it without a code. `correction.json` puts them back, so the case builds the same way every time.

**The checker says** nothing: the corrective invoice no longer claims the reduced rate.
```

`cases/credit-note/notes.md`:
```markdown
# A credit note for work that was not done

A renovation was invoiced in full, but 800.00 of painting was never carried out. The credit note takes that amount off at the same 10%.

**Why a new document.** An issued invoice cannot be edited or deleted. The change goes in a new document that refers to the original. My post-mortem ends with a checklist that asks whether your system can issue one at all.

**What GOBL does.** `correct` with `type: credit-note` writes the reference to the original, and the reason, in `preceding`.

**The checker says** nothing. It does not run the 40% check on credit and debit notes: they change only part of an operation, and the limit applies to the whole of it. The conditions on the customer and the dwelling are still checked.
```

`cases/general-discount/notes.md`:
```markdown
# A discount that does not lower the VAT

Maintenance work for a business: 10,000.00 at 21%, with a 5% discount agreed on the invoice. The discount does not say which tax it applies to.

**The law.** Ley 37/1992, art. 78.Tres.2º, leaves out of the taxable base the discounts granted at the time of the operation. The VAT should be 21% of 9,500.00, that is 1,995.00.

**What GOBL does.** It takes the discount off the total but not off the VAT base, because the discount declares no tax. The invoice comes out with 2,100.00 of VAT, 105.00 too much, and no warning. Adding `"taxes": [{ "cat": "VAT", "rate": "general" }]` to the discount brings it to 1,995.00.

**The checker says** `SCI-DISCOUNT-01`, a warning. This invoice declares no construction facts, so the checker also says it only ran the checks that need none.
```

- [x] **Step 15: Run the tests and watch them pass**

Run: `npm test`
Expected: PASS, `# tests 108`, `# fail 0`.

- [x] **Step 16: Use the command on a case, as a reader of the README would**

Run: `npm run check -- cases/materials-over-40/built.json`
Expected: exit code 1 and a report that shows `warn`, `SCI-REDUCED-RATE-01`, the 46.00% message, the path and the law. Read it as someone who has never seen the code. If anything is unclear, fix the wording in the rule and its test.

- [x] **Step 17: Run the fast gates**

Run: `npm run format`, then `npm run lint`, then `npm run typecheck`.
Expected: no errors. `format` may rewrap the case JSON files; rebuild with `npm run build:cases` afterwards and confirm `git diff --exit-code -- cases/*/built.json` is still clean.

- [x] **Step 18: Commit**

```bash
git add cases test/cases.test.mjs
git commit -m "feat: add the seven construction cases, built with GOBL core v0.505.0" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

- [x] **Step 19: Quality checkpoint 3**

Follow "Quality checkpoints" for Tasks 11 to 14. Also read the seven `notes.md` files one after another: each should say something the others do not, and none should claim more than the case shows.

---

### Task 15: README, licence, and bringing the spec up to date

> **Changed while executing (21 Sep 2026).** Jakub asked to shorten what was left, so this task was trimmed. `LICENSE` is the file `@invopop/gobl` ships: the Apache 2.0 text with its appendix, 11,357 bytes, one byte shorter than the apache.org file measured on 16 Sep 2026. It was copied from `node_modules`, so nothing had to be downloaded. The README drops the bullet that said `correct` drops `meta` (it keeps it, see Task 14), links every legal citation and the AEAT FAQ, and replaces the link to the spec with a short section on how the facts could live inside GOBL. That section comes from the spec's own sketch, checked against GOBL v0.505.0: `bill.Tax.Ext` applies to the invoice as a whole, `org.Item.Ext` exists, and the `rules` package has no warnings. `docs/superpowers/` will not be in the published tree (it stays in the history), so step 8 was skipped, and the humanizer pass also did the work of step 4. Step 7 checked 17 links: every page answers, every BOE anchor opens its article, and every relative link has its file. For step 6, Jakub confirmed the AI sentence on 22 Sep 2026. The paragraph about his family's company follows his published post-mortem, so it did not need him.

**Files:**
- Create: `LICENSE`, `README.md`
- Modify: `cases/*/notes.md` (voice pass), `docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md`

**Interfaces:**
- Consumes: everything above. The README shows real output of the command, so Tasks 11 and 14 must be done.

- [x] **Step 1: Fetch the licence from its source**

Run:
```bash
curl -sSf https://www.apache.org/licenses/LICENSE-2.0.txt -o LICENSE
head -3 LICENSE
wc -c LICENSE
```
Expected: the text starts with `Apache License` and `Version 2.0, January 2004`, and the file has 11358 bytes (checked on 16 Sep 2026).

- [x] **Step 2: Capture the real output for the README**

Run: `npx sci-check cases/materials-over-40/built.json`
Expected, exactly:
```
cases/materials-over-40/built.json
  warn     SCI-REDUCED-RATE-01  reduced-rate-material-share
           Materials cost 46.00% of the operation's base. The reduced rate for a renovation allows 40% at most.
           at $.lines[1].item.meta.materials-cost
           Ley 37/1992, art. 91.Uno.2.10º  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91

1 warning, 0 unknown
```
If the real output differs, paste the real output into the README, not this one.

- [x] **Step 3: Write the README draft**

`README.md`:
````markdown
# Spanish construction invoices in GOBL

Seven invoices from the Spanish construction trade, written as [GOBL](https://gobl.org) documents, and a small checker for the facts GOBL cannot know.

I started this after a post-mortem of an invoicing module I wrote for my family's construction company ([the article](https://jakub-wysocki-cv.netlify.app/articles/immutable-is-a-property-of-a-document.html)). Two of the bugs I found were about VAT in construction work. I wanted to see how the same cases look in GOBL, what it already gets right, and what is left to check.

## The problem in one example

A kitchen renovation for a private customer can be invoiced at 10% or at 21%. The invoice does not say which is right. That depends on whether the customer is an individual who lives there, whether the flat was finished at least two years before the works started, and whether the materials cost more than 40% of the base (Ley 37/1992, art. 91.Uno.2.10º).

GOBL builds a correct document with whatever rate you give it, and VeriFactu accepts the record. If the rate was wrong, it stays wrong. The AEAT's FAQ for VeriFactu developers uses this exact mistake, a 10% that should have been 21%, as its example of a record that only a corrective invoice can fix.

So the checker does not choose the rate. It reads the facts you declare next to the invoice and tells you when they do not support the rate, or when they are missing.

## The seven cases

| Case | What it shows | The checker says |
|---|---|---|
| [`renovation-10`](cases/renovation-10/notes.md) | A renovation that qualifies for 10% | nothing |
| [`materials-over-40`](cases/materials-over-40/notes.md) | The same job with materials at 46% of the base | a warning |
| [`two-rates`](cases/two-rates/notes.md) | 10% and 21% on one invoice | nothing, GOBL gets it right |
| [`subcontract-reverse-charge`](cases/subcontract-reverse-charge/notes.md) | A subcontractor invoicing the main contractor | a reminder about the printed mention |
| [`corrective-rate-fix`](cases/corrective-rate-fix/notes.md) | Fixing a 10% that should have been 21% | nothing |
| [`credit-note`](cases/credit-note/notes.md) | Taking off work that was not done | nothing |
| [`general-discount`](cases/general-discount/notes.md) | A discount that does not lower the VAT | a warning |

Each folder has the invoice as I wrote it (`invoice.json`), what GOBL built from it (`built.json`), what the checker should find (`findings.json`) and a short note with the law behind it.

## Try it

You need Node.js 22 or later.

```bash
npm ci
npx sci-check cases/materials-over-40/built.json
```

```
cases/materials-over-40/built.json
  warn     SCI-REDUCED-RATE-01  reduced-rate-material-share
           Materials cost 46.00% of the operation's base. The reduced rate for a renovation allows 40% at most.
           at $.lines[1].item.meta.materials-cost
           Ley 37/1992, art. 91.Uno.2.10º  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91

1 warning, 0 unknown
```

It exits with 1 when there is a warning, 0 when there is not, and 2 when it cannot read the file. Add `--json` to get the findings as JSON.

## The facts it reads

The facts go in `meta`, on the invoice and on each item. This is a convention of this repository, not part of GOBL. The definitions, with the law behind each one, are in [`conventions/facts.json`](conventions/facts.json), in the same shape GOBL uses for its own extensions.

| Where | Key | Values |
|---|---|---|
| invoice | `construction-work` | `renovation`, `rehabilitation`, `construction`, `urbanization`, `other` |
| invoice | `customer-kind` | `private-individual`, `business`, `community-of-owners` |
| invoice | `customer-role` | `developer`, `main-contractor`, `subcontractor`, `other` |
| invoice | `dwelling-use` | `private`, `other` |
| invoice | `dwelling-finished` | a date, `YYYY-MM-DD` |
| invoice | `works-started` | a date, `YYYY-MM-DD` |
| item | `construction-cost` | `labour`, `materials`, `other` |
| item | `materials-cost` | what the materials on that line cost you, such as `3200.00` |
| item | `construction-operation` | a name for lines that are not part of the job, such as `appliance-sale` |

## What GOBL already does

I checked these against GOBL core v0.505.0 before writing any rule, so the checker does not repeat them:

- It breaks VAT down by rate: 1,000.00 at 10% and 500.00 at 21% give 205.00 of VAT.
- A line with the `reverse-charge` key gets zero VAT and VeriFactu's operation class S2, also between two Spanish companies.
- It rejects a corrective invoice without the tax data of the original. The `correct` operation with `copy_tax` adds it.

## Things I found on the way

- **A discount without a tax does not lower the VAT.** An invoice-level discount that does not say which tax it applies to comes off the total but not off the VAT base. In `general-discount` that is 105.00 of VAT too much, with no warning.
- **`correct` drops the invoice's `meta`.** It keeps the items' `meta` and gives the new document a random uuid. If you keep facts in `meta`, put them back after correcting.
- **No legal mentions at build time.** GOBL does not add "inversión del sujeto pasivo" when it builds a document, and I did not find it in the sources of gobl.verifactu or gobl.html. Whatever prints the invoice has to add it.
- **Running GOBL outside Go.** The npm package `@invopop/gobl-worker` only runs in a browser; in Node it fails with `Worker is not defined`. `go install github.com/invopop/gobl.cli/cmd/gobl@latest` still installs, without a warning, a CLI pinned to GOBL v0.82. What works today is `go install github.com/invopop/gobl.dev/cmd/gobl@latest`, or the public API at `https://gobl.dev/v0`.

## What it does not do

- It is not tax advice. It checks whether the facts you declare support what the invoice claims. It cannot know whether those facts are true.
- It never changes a document.
- It does not cover new-build housing, protected housing, progress billing, retentions, or a job invoiced across several invoices, because the 40% applies to the whole job.
- It skips the 40% check on credit and debit notes, which change only part of a job.

## Rebuilding the cases

`npm run build:cases` rebuilds every `built.json`. It uses a local GOBL CLI with core v0.505.0 or later when it finds one (in `GOBL_CLI`, on the PATH or in Go's bin folder), and the public API otherwise. The GOBL version it used goes into `cases/manifest.json`.

## How it is made

Plain JavaScript modules typed with the types GOBL publishes in `@invopop/gobl`, checked by TypeScript, tested with `node:test` and formatted with Biome. No runtime dependencies. `npm run verify` runs every check on Node 22 and 24.

The design, including a sketch of how these facts could become a GOBL addon, is in [`docs/superpowers/specs`](docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md).

I built this with Claude, an AI assistant. It wrote code with me and helped check the law and GOBL's behaviour against their sources.

## Licence

Apache-2.0, the same as GOBL. If you work on invoicing in Spain and something here is wrong, I would like to hear about it.
````

- [x] **Step 4: Tighten it with `writing-clearly-and-concisely`**

Invoke the `writing-clearly-and-concisely` skill on `README.md`. Apply what makes it shorter and clearer. Keep every number, command, key and link exactly as they are.

- [x] **Step 5: Voice pass with `humanizer`**

Invoke the `humanizer` skill on `README.md` and on the seven `cases/*/notes.md`. Jakub's rules on top of it: plain B2 English; no clever one-line hooks or closing morals; no em dashes; no lists of three used for rhythm; contractions are fine; concrete numbers stay. Apply the edits.

- [x] **Step 6: Jakub checks the AI sentence and the story**

Stop and show Jakub two things before going on: the sentence about building this with Claude, and the paragraph about his family's company. He confirms them or rewrites them in his own words. Do not decide them for him.

- [x] **Step 7: Check every claim and link in the README**

Run:
```bash
for url in https://gobl.org https://jakub-wysocki-cv.netlify.app/articles/immutable-is-a-property-of-a-document.html https://gobl.dev/v0/ https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740 https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 30 "$url")  $url"
done
```
Expected: `200` for every URL. A status code says nothing about the `#a<article>` anchors, because the anchor never reaches the server, so check that each cited anchor opens its article:
```bash
node --input-type=module -e '
import { SOURCES } from "./src/sources.mjs";
for (const { title, url } of Object.values(SOURCES)) {
  const [page, anchor] = url.split("#");
  const html = await (await fetch(page)).text();
  const at = html.indexOf(`id="${anchor}"`);
  const first = at >= 0 ? html.indexOf("Artículo ", at) : -1;
  const ok = first >= 0 && html.startsWith(`Artículo ${anchor.slice(1)}.`, first);
  console.log(ok ? "ok  " : "FAIL", url, "|", title);
}
'
```
Expected: four `ok` lines. The loop does not see the Código Civil link in the comment of `src/rules/reduced-rate-dwelling-age.mjs` (added in Task 6), so check it by hand: `https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763#art5` must open "Artículo 5." (the Civil Code page uses `art` in its anchors, not `a`; checked on 17 Sep 2026). Then open each relative link (`cases/*/notes.md`, `conventions/facts.json`, the spec) and confirm the file exists. Compare the numbers in the README (205.00, 105.00, v0.505.0, v0.82, 46%) with `built.json`, `cases/manifest.json` and the notes.

- [x] **Step 8: Bring the spec up to date with what was built**

Edit `docs/superpowers/specs/2026-09-16-spanish-construction-invoices-design.md`:
- In **Components**, add rows for `src/sources.mjs` (the legal sources), `src/definitions.mjs` (loads and validates `facts.json`), `src/claims.mjs` (what an invoice claims), `src/materials-share.mjs` (the materials share of the operation), `src/format.mjs` (the text report), `src/cases.mjs` (builds one case), `src/cli.mjs` (the command logic behind `bin/check.mjs`) and `src/invoice-shape.mjs` (turns away a document without the shape of a built GOBL invoice), and describe `src/engine.mjs` as refusing a CLI older than core v0.505.0.
- In **Error handling**, change the exit codes line to: "Exit codes: 0 when there are no findings, only `unknown` findings, or only the notice; 1 when there is any `warn`; 2 when the command cannot read the file, the file is not a GOBL invoice, or the invoice lacks the shape of a built one (the message names the first part that does). The command reads UTF-8 with or without a byte order mark, and UTF-16 with one, as Windows PowerShell 5.1 saves redirected output."
- In **When rules run**, add: "`SCI-REDUCED-RATE-01` does not run on credit or debit notes: they adjust part of an operation, and the 40% applies to the whole operation."
- In **Repository layout**, add `src/cli.mjs`, `test/` and `test-helpers/`.
- Replace **Open questions for the plan** item 1 with: "Resolved on 16 Sep 2026: neither `gobl.verifactu` (15 source files) nor `gobl.html` (79 source files and its Spanish translations) writes the reverse-charge mention, so `legal-mention-not-in-json` stays a reminder."

- [x] **Step 9: Run every gate**

Run: `npm run format`, then `npm run verify`.
Expected: no lint or type errors, `pass 108` and `fail 0` on Node 22 and on Node 24.

- [x] **Step 10: Commit**

```bash
git add LICENSE README.md cases docs/superpowers/specs
git commit -m "docs: add the README and licence, and bring the spec up to date" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 16: Final verification and code review

**Files:**
- Modify: whatever the review finds, test first.

- [x] **Step 1: Invoke `verification-before-completion`**

Follow the skill. Nothing is called done without fresh evidence from the commands below, run now, not remembered.

- [x] **Step 2: Start from a clean install and run everything**

Run:
```bash
rm -rf node_modules
npm ci
npm run verify
npm run build:cases
git diff --exit-code -- cases
```
Expected: `npm ci` without errors; `verify` passes on Node 22 and 24 with `pass 108`; `build:cases` prints the seven cases with core v0.505.0; no diff.

- [x] **Step 3: Run the command on every case and compare with the expected exit codes**

Run:
```bash
for c in corrective-rate-fix credit-note general-discount materials-over-40 renovation-10 subcontract-reverse-charge two-rates; do
  npx sci-check "cases/$c/built.json" > /dev/null; echo "$? $c"
done
```
Expected:
```
0 corrective-rate-fix
0 credit-note
1 general-discount
1 materials-over-40
0 renovation-10
0 subcontract-reverse-charge
0 two-rates
```

- [ ] **Step 4: Walk the spec once more**

Read the spec top to bottom and point at the code or the test for each requirement: the seven cases, the nine facts and how the 40% is computed, the eight rules and when they run, the finding format, error handling, the engine choice, the runtimes and the risks table. Write down anything without a home and fix it before the review.

> **Changed while executing (22 Sep 2026).** Step 4 was skipped: Jakub asked to shorten what was left, `docs/superpowers/` is not published, and the review of step 5 compared the code with the spec anyway. The review fixes are in `fc01aed` (the two critical points and important 4 and 6) and `f67257f` (the rest), with 119 tests. The two decisions of step 8 are closed: `docs/superpowers/` leaves the repository in the last commit, and Jakub confirmed the AI sentence on 22 Sep.

- [x] **Step 5: Request the code review**

Invoke `requesting-code-review`. This is the one subagent Jakub allowed. Give it the spec, this plan, and the range from the spec commit (`aaaa42c`) to `HEAD`. Ask it to look for correctness bugs first (the 40% arithmetic, dates, paths, exit codes), then structure, naming, duplication and usability of the command and the README.

- [x] **Step 6: Handle the review with `receiving-code-review`**

Invoke `receiving-code-review`. Check each point against the code before changing anything; push back on points that are wrong, with the reason. For each accepted bug: a failing test first, then the fix. Run `npm run verify` after each change.

- [x] **Step 7: Commit the fixes**

```bash
git add -A
git commit -m "fix: address the code review" -m "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```
Skip this step if the review changed nothing.

- [x] **Step 8: Stop and report to Jakub, without pushing**

Do not push, do not create a GitHub repository and do not open pull requests; if `finishing-a-development-branch` offers them, keep everything local. Report:
- what was built, with the evidence from Steps 2 and 3;
- what the review found and what changed;
- the decisions left for him: whether `docs/superpowers/` stays in the published repository (the README links to the spec), the final wording of the AI sentence, and when to publish.
