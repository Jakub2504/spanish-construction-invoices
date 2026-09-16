# Spanish construction invoices in GOBL — design

Date: 2026-09-16 · Status: approved, ready for an implementation plan

## What this is

A small open pack of six real invoicing situations from the Spanish construction
trade, written as [GOBL](https://gobl.org) documents, plus a checker for the part
GOBL cannot know: the facts of the job that decide which VAT rate the invoice may
claim.

It comes out of a post-mortem of an invoicing module I built for my family's
construction company and audited in August 2026
([article](https://jakub-wysocki-cv.netlify.app/articles/immutable-is-a-property-of-a-document.html)). Two of the bugs in it were
bugs about Spanish construction VAT, and both of them are cases here.

## Why a checker at all

In a renovation job the applicable rate is not a property of the customer or of
the job. It falls out of the arithmetic of the quotation itself: the reduced 10%
rate needs, among other conditions, that the materials the contractor supplies
cost no more than 40% of the taxable base (Ley 37/1992, art. 91.Uno.2.10º). An
invoice that claims 10% without recording those facts cannot be checked by
anyone, including its issuer. GOBL will happily build it, VeriFactu will accept
it, and the error stays on record: the AEAT's own developer FAQ (v1.3, 4 Dec
2025, clarification 17) uses exactly this — a 10% that should have been 21% — as
its example of an accepted record that can only be undone with a corrective
invoice.

So the checker never decides a rate. It reports what the document does not
support.

## Scope: the six cases

| Case | What it shows |
|---|---|
| `renovation-10` | Renovation of a 2004 dwelling, private customer, materials at 32% of the base. Reduced rate, clean |
| `materials-over-40` | The same job with materials at 46%: the 10% claim is no longer supported |
| `two-rates` | Renovation labour at 10% and an appliance sale at 21% on one invoice, with the per-rate breakdown |
| `subcontract-reverse-charge` | Subcontractor to main contractor: zero VAT, operation class S2 (art. 84.Uno.2º.f) |
| `corrective-rate-fix` | Corrective invoice replacing a 10% invoice that should have been 21% |
| `credit-note` | Credit note for work that was not carried out |

## Non-goals

- It is not tax advice, and it never rewrites a document.
- It does not re-implement what GOBL already validates.
- It does not cover new-build housing, protected housing (VPO), progress billing
  (certificaciones de obra) or retention guarantees. Those are real construction
  cases and they are out of scope on purpose: I have not lived them.

## What GOBL already does (verified 16 Sep 2026, GOBL v0.505)

Everything in this list is something the checker does **not** do. It is worth
writing down because it is not obvious from the outside, and because it is what
makes the checker small.

- **Per-rate breakdown.** An invoice with 1,000 € at 10% and 500 € at 21% builds
  with a rate breakdown carrying base, percent and amount for each, and a total
  tax of **205.00 €**. (My own module stored 315.00 for the same input.)
- **Reverse charge.** A line with the tax key `reverse-charge` gets a zero quota
  and the extension `es-verifactu-op-class: S2`, with no residency check on the
  customer, so a domestic Spain-to-Spain construction reverse charge works.
- **Corrective invoices.** A corrective without the preceding invoice's tax data
  is rejected: `GOBL-ES-VERIFACTU-BILL-INVOICE-03`, "preceding invoice tax data
  is required for corrective invoices". The supported way to produce one is the
  `correct` operation with `copy_tax: true`, which copies the original tax
  totals — including the wrong rate — into `preceding`.
- **Correction options.** `type` is required and is one of `credit-note`,
  `corrective`, `debit-note`; `issue_date`, `series`, `reason`, `stamps`, `ext`
  and `copy_tax` are optional.

One thing GOBL does **not** do at build time: it does not add the legal mentions
defined in the Spanish regime's scenarios. Documents tagged `cash-basis`,
`simplified-scheme` or `copy`, and reverse-charge documents, all build with an
empty `notes` array. The mention required on a reverse-charge invoice (Real
Decreto 1619/2012, art. 6.1.m) therefore has to come from whatever produces the
final document — the format converter or the renderer. The checker raises this
as a reminder, not as an error.

## Where the facts live

`bill.Line` has no `meta` field. `bill.Invoice` and `org.Item` do, and both
survive a build unchanged (verified against the local CLI and the public API).
Meta keys must match `^(?:[a-z]|[a-z0-9][a-z0-9-+]*[a-z0-9])$`, so every key
below is lowercase with dashes.

**This is a convention of this repository, not part of GOBL.** The README says so
in the same words.

Invoice level (`meta`):

| Key | Values | Why it is needed |
|---|---|---|
| `construction-work` | `renovation`, `other` | Only renovation work can reach the reduced rate under art. 91.Uno.2.10º |
| `customer-kind` | `private-individual`, `business` | The reduced rate needs a recipient who is not acting as a business |
| `dwelling-use` | `private`, `other` | The dwelling must be used privately |
| `dwelling-finished` | a date | The building must have been finished at least two years before the work |

Item level (`item.meta`):

| Key | Values | Why it is needed |
|---|---|---|
| `construction-cost` | `labour`, `materials`, `other` | The 40% threshold is computed from these |
| `construction-operation` | any id, default `main` | Groups the lines of one job, so an unrelated sale on the same invoice does not count towards the threshold |

The material share is computed per operation: the sum of the line totals labelled
`materials` divided by the sum of all line totals in that operation. Lines
without an operation id belong to `main`; lines the issuer excludes get their own
id, which is how `two-rates` keeps the appliance out of the renovation.

## Architecture

```
cases/<case>/invoice.json     hand-written GOBL document with the facts in meta
        |
        v   scripts/build-cases.mjs   (engine: local CLI, or public API)
cases/<case>/built.json       totals, per-rate breakdown, VeriFactu extensions
        |
        v   src/check.mjs             (pure functions over invoice + facts)
findings                      id, severity, article, explanation
```

`built.json` is committed. Tests read it from disk, so the test suite runs
offline and needs no engine at all. The engine is only needed to regenerate.

### Components

| File | Responsibility |
|---|---|
| `src/engine.mjs` | The only impure module. Runs `gobl build` / `gobl correct` through the local CLI if present, otherwise the public API at gobl.dev. Records which engine and which GOBL version produced each output |
| `src/facts.mjs` | Reads the meta conventions off a document and computes the material share per operation |
| `src/rules/*.mjs` | One rule per file. Pure: `(invoice, facts) => finding[]` |
| `src/check.mjs` | Runs every rule, sorts findings by severity |
| `bin/check.mjs` | CLI. Prints findings, exits 1 if any `error` or `warn` |
| `scripts/build-cases.mjs` | Regenerates every `built.json` and stamps the engine version |

### Engine decision, and the two dead ends

Checked on 16 Sep 2026:

- `@invopop/gobl-worker` (npm, 0.505.2) is described as a Node package but fails
  in Node 20 with `ReferenceError: Worker is not defined`; its bundle reaches for
  `self.Blob`, `self.URL` and `self.location`. It is for browsers.
- `github.com/invopop/gobl.cli` is deprecated. Its last commit is from 23 Jul
  2024 and is titled "Deprecating", and it pins GOBL v0.82.0. Installed, it
  builds documents without any per-rate breakdown and without VeriFactu
  extensions.
- **What works:** `go install github.com/invopop/gobl.dev/cmd/gobl@latest`, which
  tracks GOBL v0.505 with the full addon set, and the public HTTP API at
  `https://gobl.dev/v0`. Both give byte-identical results on the test case
  (S2, zero quota, extensions preserved).

This map goes in the README. It is not written down anywhere else, and anyone
starting with GOBL outside Go loses an afternoon to it.

## The rules

All six are about facts the engine cannot know. Severity `error` means the
document contradicts itself, `warn` means the facts contradict the claim, and
`unknown` means the facts needed to judge are missing. Missing facts are never
silence.

| id | Severity | Fires when |
|---|---|---|
| `reduced-rate-material-share` | warn | Renovation, reduced rate, and the computed material share for the operation is above 40% (art. 91.Uno.2.10º) |
| `reduced-rate-facts-missing` | unknown | Reduced rate on renovation while any of the four invoice facts is missing, or the lines carry no `construction-cost` labels |
| `reduced-rate-dwelling-age` | warn | `dwelling-finished` is less than two years before `issue_date` |
| `reduced-rate-customer-kind` | warn | `customer-kind` is `business`, or `dwelling-use` is not `private` |
| `reverse-charge-facts-missing` | unknown | A line uses the `reverse-charge` key while the invoice does not record a construction work and a business customer |
| `legal-mention-not-in-json` | unknown | The document uses reverse charge: the built JSON carries no note with the mention required by RD 1619/2012 art. 6.1.m, so it must come from the converter or the renderer |

Each finding carries its rule id, severity, the article it rests on, the path
inside the document, and one sentence in plain English.

## Error handling

- A missing or unreadable fact produces an `unknown` finding. The checker never
  throws on bad input and never assumes a default.
- Unknown meta keys are ignored, so a document can carry other conventions.
- Engine failures (no CLI, API down, non-200) fail `build-cases` loudly with the
  engine name and the response. They never reach the checker.
- Exit codes: 0 when there is nothing or only `unknown`; 1 when there is any
  `warn` or `error`.

## Testing

Test-driven, and offline by default.

1. **Rule tests.** Each rule gets its tests before the rule exists, over minimal
   in-memory documents. No files, no engine.
2. **Fact tests.** The material share per operation, including the case where an
   unrelated line sits on the same invoice.
3. **Case tests.** For every case folder, run the checker over `built.json` and
   compare with the committed `findings.json`. Three of the six cases are
   expected to produce nothing: `renovation-10` is a clean claim, and
   `corrective-rate-fix` and `credit-note` exist to show what GOBL enforces on
   its own. An empty `findings.json` is a result, and the test asserts it.
4. **Engine parity, run by hand.** `npm run build:cases` regenerates and the diff
   must be empty. Not part of `npm test`, because it needs the engine.

Runner: `node --test`, which ships with Node 20. No test framework, no build step.

## Repository layout

```
spanish-construction-invoices/
  README.md            what it is, the six cases, the story, the limits, AI use
  LICENSE              Apache-2.0, the same licence as GOBL
  package.json         type: module, scripts: test, check, build:cases
  bin/check.mjs
  src/                 engine.mjs, facts.mjs, check.mjs, findings.mjs, rules/
  cases/<case>/        invoice.json, built.json, findings.json, notes.md
  scripts/build-cases.mjs
  docs/superpowers/    this spec and the implementation plan
```

Each `notes.md` holds the law behind the case, what VeriFactu receives, and,
where there is one, what my own module got wrong.

## Risks

| Risk | What we do about it |
|---|---|
| GOBL moves fast (0.505 to 0.507 in one week) | Pin the version, stamp it into every `built.json`, and keep regeneration to one command |
| The meta convention could collide with a future GOBL feature | Every key is prefixed `construction-` or is a plain fact name, and the README calls it a convention of this repo |
| Getting the law wrong | Cite the article next to every rule, claim nothing beyond the four conditions, and invite corrections in the README |
| Leaning on a public service | The local CLI is the default engine; the API is the fallback |
| Someone reads the checker as tax advice | It reports, never fixes; `unknown` is a first-class result; the README states it plainly |

## Open questions for the plan

1. Does the VeriFactu XML produced by `gobl.verifactu` carry the reverse-charge
   mention? It decides the wording of `legal-mention-not-in-json`.
2. Whether to prepare a documentation pull request for Invopop about domestic
   reverse charge. Decided after the pack is finished; Jakub pushes anything that
   leaves this machine.
