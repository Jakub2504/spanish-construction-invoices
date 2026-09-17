# Spanish construction invoices in GOBL — design

Date: 2026-09-16 · Status: approved, then revised the same day after checking
the law and the tooling · Ready for an implementation plan

## What this is

A small open pack of seven real invoicing situations from the Spanish
construction trade, written as [GOBL](https://gobl.org) documents, plus a checker
for the part GOBL cannot know: the facts of the job that decide whether a reduced
VAT rate or a reverse charge is allowed.

It comes out of a post-mortem of an invoicing module I built for my family's
construction company and audited in August 2026
([article](https://jakub-wysocki-cv.netlify.app/articles/immutable-is-a-property-of-a-document.html)).
Two of the bugs in it were about Spanish construction VAT, and both of them are
cases here.

## Why a checker at all

A renovation of a private home can be invoiced at 10% or at 21%. What decides it
is not written on the invoice. Under Ley 37/1992, art. 91.Uno.2.10º, the reduced
rate needs all three of these:

- a) the recipient is an individual, not acting as a business, who uses the
  dwelling privately, or a community of owners (the second paragraph of a);
- b) the construction or rehabilitation of the dwelling finished at least two
  years before the works started;
- c) the contractor supplies no materials, or their **cost** does not exceed 40%
  of the taxable base of the operation.

None of this is in a GOBL invoice, and VeriFactu does not receive it. GOBL will
build a 10% invoice that should have been 21%, VeriFactu will accept it, and the
error stays on record: the AEAT's developer FAQ (v1.3, 4 Dec 2025, clarification
17) uses exactly this, a 10% that should have been 21%, as its example of an
accepted record that can only be undone with a corrective invoice.

Reverse charge in construction has the same shape. Under art. 84.Uno.2º.f it
covers works for the urbanisation of land or the construction or rehabilitation
of buildings, contracted between the developer and the contractor, and it extends
to the main contractor and to subcontractors in the same conditions. An ordinary
renovation is not on that list. The customer must also act as a business, and a
community of owners that has its building worked on does not, as a rule ([DGT
ruling V1576-25](https://petete.tributos.hacienda.gob.es/consultas/?num_consulta=V1576-25),
5 Sep 2025). GOBL applies a reverse charge to any line that
carries the key.

So the checker never decides a rate. It reports what the declared facts do not
support, and it says so when the facts are not there.

## Scope: the seven cases

| Case | What it shows | Expected findings |
|---|---|---|
| `renovation-10` | Renovation of a dwelling finished in 2004, works started in 2026, private customer, materials costing 32% of the base. Reduced rate | none |
| `materials-over-40` | The same job with materials costing 46% of the base | `reduced-rate-material-share` (warn) |
| `two-rates` | Renovation at 10% and an appliance sold at 21% on the same invoice, the appliance outside the renovation | none |
| `subcontract-reverse-charge` | A subcontractor on a new building invoices the main contractor: zero VAT, operation class S2 | `legal-mention-not-in-json` (unknown) |
| `corrective-rate-fix` | Corrective invoice replacing a 10% invoice that should have been 21%, produced with `correct` | none |
| `credit-note` | Credit note for work that was not carried out | none |
| `general-discount` | Work for a business at 21% with a 5% invoice-level discount that declares no tax, so VAT is charged on the undiscounted base | `document-discount-without-tax` (warn) |

## Non-goals

- It is not tax advice, and it never rewrites a document.
- It does not re-implement what GOBL already validates.
- It cannot verify a fact, only whether the declared facts support the claim.
  Whether a job is a renovation or a rehabilitation is a legal qualification that
  the issuer declares.
- It does not cover new-build housing, protected housing, progress billing,
  retention guarantees, or one operation invoiced across several invoices (the
  40% applies to the base of the whole operation, and the checker sees one
  invoice). These are real cases, left out on purpose.

## What GOBL already does (verified 16 Sep 2026, GOBL v0.505)

The checker does none of the following, because GOBL does it:

- **Per-rate breakdown.** An invoice with 1,000 € at 10% and 500 € at 21% builds
  with base, percent and amount for each rate and a total tax of **205.00 €**,
  which is what RD 1619/2012 art. 6.2.c asks for when an invoice mixes rates. My
  own module stored 315.00 for the same input.
- **Reverse charge.** A line with the tax key `reverse-charge` gets a zero quota
  and `es-verifactu-op-class: S2`, with no residency check on the customer, so a
  domestic reverse charge builds.
- **Corrective invoices.** A corrective without the preceding invoice's tax data
  is rejected with `GOBL-ES-VERIFACTU-BILL-INVOICE-03`. The supported way to
  produce one is the `correct` operation with `copy_tax: true`, which copies the
  original tax totals, wrong rate included, into `preceding`.
- **Correction options.** `type` is required and is one of `credit-note`,
  `corrective` or `debit-note`; `issue_date`, `series`, `reason`, `stamps`, `ext`
  and `copy_tax` are optional.

And two things it does not do, also verified:

- **No legal mentions at build time.** Documents tagged `cash-basis`,
  `simplified-scheme` or `copy`, and reverse-charge documents, all build with an
  empty `notes` array. The mention a reverse-charge invoice must carry (RD
  1619/2012 art. 6.1.m) has to come from the format converter or the renderer.
- **An invoice-level discount without `taxes` does not reduce the VAT base.** With
  10,050.00 € of lines at 10% and a 5% discount, the invoice total is 9,547.50 €
  but VAT is computed on 10,050.00 € (1,005.00 € instead of 954.75 €), with no
  warning. Declaring the tax on the discount fixes it. Discounts granted at the
  time of the operation are excluded from the taxable base (Ley 37/1992, art.
  78.Tres.2º).

## Where the facts live

`bill.Line` has no `meta` field. `bill.Invoice` and `org.Item` do, and both
survive a build unchanged (verified with the local CLI and the public API). Meta
keys must match `^(?:[a-z]|[a-z0-9][a-z0-9-+]*[a-z0-9])$` and meta values are
strings.

**This is a convention of this repository, not part of GOBL.** The README says so
in the same words. The facts are declared in `conventions/facts.json`, in the same
shape GOBL uses for addon extensions (`cbc.Definition`: a key, names in English
and Spanish, the allowed values and the legal sources), and the checker validates
every value against it.

Invoice level (`meta`), describing the construction operation:

| Key | Values | Used by |
|---|---|---|
| `construction-work` | `renovation`, `rehabilitation`, `construction`, `urbanization`, `other` | Reduced rate (renovation only) and reverse charge (construction, rehabilitation, urbanization) |
| `customer-kind` | `private-individual`, `business`, `community-of-owners` | Reduced rate (a) and reverse charge |
| `customer-role` | `developer`, `main-contractor`, `subcontractor`, `other` | Reverse charge |
| `dwelling-use` | `private`, `other` | Reduced rate (a) |
| `dwelling-finished` | date, `YYYY-MM-DD` | Reduced rate (b) |
| `works-started` | date, `YYYY-MM-DD` | Reduced rate (b) |

Item level (`item.meta`):

| Key | Values | Used by |
|---|---|---|
| `construction-cost` | `labour`, `materials`, `other` | Reduced rate (c) |
| `materials-cost` | decimal amount, on `materials` lines | Reduced rate (c): what those materials cost the contractor |
| `construction-operation` | any key, default `main` | Lines with a value other than `main` are outside the construction operation |

How the 40% is computed:

- Every line in `main` must carry `construction-cost`. An unlabelled line could
  be materials, so if one is missing the share is not computed and the finding
  is `unknown`.
- The base of the operation is the sum of the line `total` values (after line
  discounts) of the lines in `main`.
- The materials cost is the sum of `materials-cost` over the `materials` lines in
  `main`.
- The claim holds when cost × 100 ≤ base × 40, in integer cents. No floating
  point anywhere. "Does not exceed" means exactly 40% is allowed.
- If any `materials` line has no `materials-cost`, the figure the law uses is
  unknown. The finding is `unknown` and shows the invoiced materials share as an
  approximation, saying that the invoiced price is not the cost.
- If the invoice has invoice-level discounts or charges, they cannot be allocated
  to the operation, and the finding is `unknown`.

A value outside its definition in `facts.json` counts as missing, and the finding
names the rejected value.

## Architecture

```
cases/<case>/invoice.json     hand-written GOBL document with the facts in meta
        |
        v   scripts/build-cases.mjs   (engine: local CLI, or public API)
cases/<case>/built.json       totals, per-rate breakdown, VeriFactu extensions
        |
        v   src/check.mjs             (pure functions over the built document)
findings                      code, rule, severity, paths, message, sources
```

`built.json` is committed. Tests read it from disk, so the test suite runs offline
and needs no engine. The engine is only needed to regenerate the cases.

### Components

| File | Responsibility |
|---|---|
| `src/engine.mjs` | The only impure module. Runs `gobl build` and `gobl correct` through the local CLI if it is installed, otherwise through the public API at gobl.dev. Records which engine and which GOBL version produced each output |
| `src/money.mjs` | Parses GOBL decimal strings into integer cents (`BigInt`) and compares shares by cross-multiplication |
| `src/facts.mjs` | Reads the facts off a document, validates them against `conventions/facts.json`, and computes the base and the materials cost of the operation |
| `src/rules/*.mjs` | One rule per file. Pure: `(invoice, facts) => finding[]` |
| `src/check.mjs` | Runs every rule and sorts the findings by severity |
| `bin/check.mjs` | The command line. Prints the findings and sets the exit code |
| `scripts/build-cases.mjs` | Regenerates every `built.json` and stamps the engine and version |
| `conventions/facts.json` | The fact definitions, with their legal sources |

### Findings speak GOBL's format

GOBL's own validation faults look like
`{"code": "GOBL-ES-VERIFACTU-BILL-INVOICE-03", "paths": ["$.doc.preceding[0].tax"], "message": "..."}`.
Findings keep those three fields and add three of their own:

```json
{
  "code": "SCI-REDUCED-RATE-01",
  "rule": "reduced-rate-material-share",
  "severity": "warn",
  "paths": ["$.lines[1].item.meta.materials-cost"],
  "message": "Materials cost 46% of the operation's base. The reduced rate allows 40% at most.",
  "sources": [{ "title": "Ley 37/1992, art. 91.Uno.2.10º", "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91" }]
}
```

The `SCI-` prefix keeps these codes clearly apart from GOBL's `GOBL-` codes. Paths
are relative to the invoice document.

### Types and runtime

- **Plain JavaScript modules, no build step.** JSDoc annotations use the types GOBL
  generates from its own JSON schemas (`@invopop/gobl`, pinned to the engine's
  GOBL version), checked with `tsc --noEmit --checkJs`. Verified: it rejects
  `line.totals` and suggests `total`.
- **Node 22 or later**, declared in `engines`. The tests run on Node 22 and on
  Node 24 through `npx`, without changing the Node installed on the machine
  (verified on both). Node 20 reached end of life on 30 Apr 2026; Node 24 is
  supported until 30 Apr 2028.
- **Test runner:** `node --test`. Development dependencies: `@invopop/gobl` (types
  only) and `typescript`. No runtime dependencies.

### Engine decision, and the two dead ends

Checked on 16 Sep 2026:

- `@invopop/gobl-worker` (npm, 0.505.2) is described as a Node package but fails in
  Node 20 with `ReferenceError: Worker is not defined`. Its bundle reaches for
  `self.Blob`, `self.URL` and `self.location`. It is for browsers.
- `github.com/invopop/gobl.cli` says in its README that it is deprecated and that
  the CLI moved back to the main gobl repository. It is not there any more:
  `go install github.com/invopop/gobl/cmd/gobl@latest` fails with "does not
  contain package". Meanwhile `go install github.com/invopop/gobl.cli/cmd/gobl@latest`
  still installs a build pinned to GOBL v0.82.0, without a warning, and that build
  produces no per-rate breakdown and no VeriFactu extensions.
- **What works:** `go install github.com/invopop/gobl.dev/cmd/gobl@latest`, which
  tracks GOBL v0.505 with the full addon set, and the public HTTP API at
  `https://gobl.dev/v0`. Both give identical results on the test case (S2, zero
  quota, extensions and meta preserved).

This goes in the README too. Anyone starting with GOBL outside Go runs into it.

## The rules

Eight rules, all about facts the engine cannot know. `warn` means the declared
facts contradict the claim; `unknown` means the facts needed to judge are
missing. None of them is an `error`: contradictions inside the document itself are
what GOBL already rejects.

| Code | Rule | Severity | Fires when | Source |
|---|---|---|---|---|
| `SCI-REDUCED-RATE-01` | `reduced-rate-material-share` | warn / unknown | Renovation with reduced-rate lines: the declared materials cost is above 40% of the operation's base (warn); a line of the operation has no `construction-cost`, a materials line has no `materials-cost`, or there are invoice-level discounts or charges (unknown) | Ley 37/1992, art. 91.Uno.2.10º |
| `SCI-REDUCED-RATE-02` | `reduced-rate-dwelling-age` | warn / unknown | The works started less than two years after the dwelling was finished (warn); either date is missing (unknown) | Ley 37/1992, art. 91.Uno.2.10º |
| `SCI-REDUCED-RATE-03` | `reduced-rate-customer` | warn / unknown | The customer acts as a business, or a customer who is not a community of owners does not use the dwelling privately (warn); `customer-kind` is missing, or `dwelling-use` is missing for a customer who is neither a business nor a community of owners (unknown). A community of owners needs no `dwelling-use` | Ley 37/1992, art. 91.Uno.2.10º |
| `SCI-REDUCED-RATE-04` | `reduced-rate-facts-missing` | unknown | Reduced-rate lines on an invoice that declares construction facts but no `construction-work`, so the checker cannot tell whether the reduced-rate rules apply | Ley 37/1992, art. 91.Uno.2.10º |
| `SCI-REVERSE-CHARGE-01` | `reverse-charge-scope` | warn | Reverse charge on work declared as `renovation` or `other`, or for a customer who is a private individual or a community of owners, or whose role is `other` | Ley 37/1992, art. 84.Uno.2º.f |
| `SCI-REVERSE-CHARGE-02` | `reverse-charge-facts-missing` | unknown | Reverse charge with no declared `construction-work` or `customer-role`, or with no `customer-kind` when the customer is the developer (a main contractor or a subcontractor acts as a business by definition) | Ley 37/1992, art. 84.Uno.2º.f |
| `SCI-MENTION-01` | `legal-mention-not-in-json` | unknown | Reverse charge is used and the built JSON has no note with the required mention, so it must come from the converter or the renderer | RD 1619/2012, art. 6.1.m |
| `SCI-DISCOUNT-01` | `document-discount-without-tax` | warn | An invoice-level discount declares no VAT in its `taxes` on an invoice with taxed lines (GOBL takes a discount off the base of the taxes it declares, and only those) | Ley 37/1992, art. 78.Tres.2º |

**When rules run.** Rules 01 to 07 need construction facts. The reduced-rate rules
run when `construction-work` is `renovation`, or when it is missing (rule 04). A
reduced rate on other kinds of work, such as new-build housing, is out of scope
and produces nothing. An invoice that declares no construction fact at all gets a
single notice, "no construction facts declared", instead of findings. Rule
`SCI-DISCOUNT-01` needs no facts and runs on any invoice.

Each finding's `sources` link to the consolidated text in the BOE: Ley 37/1992 is
`BOE-A-1992-28740` and RD 1619/2012 is `BOE-A-2012-14696`. Every article cited
here was read in its consolidated text on 16 Sep 2026: RD 1619/2012 in the BOE,
and Ley 37/1992 in the consolidated edition published by Noticias Jurídicas.

## Error handling

- A missing, unreadable or invalid fact produces an `unknown` finding. The checker
  never throws on bad input and never assumes a default, except
  `construction-operation`, which defaults to `main` as documented above.
- Unknown meta keys are ignored, so a document can carry other conventions.
- Engine failures (no CLI, API down, a response that is not 200) make
  `build-cases` fail loudly, with the engine name and the response. They never
  reach the checker.
- Exit codes: 0 when there are no findings, only `unknown` findings, or only the
  notice; 1 when there is any `warn`.

## How this would look inside GOBL

A sketch, not a plan anyone at Invopop has agreed to.

- The facts would become the extensions of an addon, say `es-construction-v1`,
  declared as `cbc.Definition` with names and legal sources, the way
  `es-verifactu-v1` declares its own. Invoice-level facts would go in `tax.ext`,
  which GOBL describes as extensions applied to the invoice as a whole, and
  item-level facts in `item.ext`. Both fields exist today.
- GOBL's `rules` framework is pass or fail and has no warnings. So only the
  clearest contradictions could become GOBL rules, numbered the GOBL way (01 to 09
  for field checks, 10 to 19 for cross-field checks): a reverse charge on work
  declared as a renovation, or a declared materials cost above 40% with a reduced
  rate. The `unknown` findings would stay outside GOBL, as tooling.
- The extension values in the addons I read are short codes (`S2`, `01`). Whether
  a date or an amount belongs in an extension is the first question to ask the
  people who maintain GOBL.

## Testing

Test-driven, and offline by default.

1. **Money.** Decimal strings to cents, and the 40% boundary: exactly 40.00% is
   allowed, 40.01% is not.
2. **Facts.** Reading and validating against `facts.json`; the base and the
   materials cost of the operation, including a line outside it, a line with its
   own discount, a materials line without a declared cost, and an invoice-level
   discount.
3. **Rules.** Each rule gets its tests before it exists, over minimal in-memory
   documents. No files, no engine.
4. **Cases.** For each of the seven case folders, run the checker over
   `built.json` and compare with the committed `findings.json`. Four cases are
   expected to produce nothing (`renovation-10`, `two-rates`,
   `corrective-rate-fix`, `credit-note`). An empty `findings.json` is a result,
   and the test asserts it.
5. **Types.** `npm run typecheck` runs `tsc --noEmit --checkJs` over `src/`, `bin/`
   and `scripts/`.
6. **Runtimes.** `npm test` passes on Node 22 and on Node 24.
7. **Engine parity, run by hand.** `npm run build:cases` regenerates the cases and
   the diff must be empty. It is not part of `npm test`, because it needs the
   engine.

## Repository layout

```
spanish-construction-invoices/
  README.md             what it is, the seven cases, the story, the limits, AI use
  LICENSE               Apache-2.0, the same licence as GOBL
  package.json          type: module, engines node >=22, scripts: test, typecheck, check, build:cases
  jsconfig.json         checkJs settings for tsc
  .gitignore
  bin/check.mjs
  src/                  engine.mjs, money.mjs, facts.mjs, check.mjs, findings.mjs, rules/
  conventions/facts.json
  cases/<case>/         invoice.json, built.json, findings.json, notes.md
  scripts/build-cases.mjs
  docs/superpowers/     this spec and the implementation plan
```

Each `notes.md` holds the law behind the case, what VeriFactu receives and, where
there is one, what my own module got wrong.

## Risks

| Risk | What we do about it |
|---|---|
| GOBL moves fast (0.505 to 0.507 in one week) | Pin the version, stamp it into every `built.json`, keep regeneration to one command |
| Node versions age | `engines` set to Node 22 or later, tests run on 22 and 24 |
| The meta convention could collide with a future GOBL feature | The keys are declared in `facts.json` and the README calls them a convention of this repo |
| Getting the law wrong | Every rule cites its article, the texts were read on 16 Sep 2026, and the README invites corrections |
| A declared qualification is wrong (a renovation declared as a rehabilitation) | The checker cannot know, and the README says so |
| The cost of the materials is not on the invoice | Without it the result is `unknown`, with the invoiced share shown as an approximation |
| Leaning on a public service | The local CLI is the default engine and the API is the fallback |
| Someone reads the checker as tax advice | It reports and never fixes, `unknown` is a first-class result, and the README says it plainly |

## Open questions for the plan

1. Does the VeriFactu XML produced by `gobl.verifactu` carry the reverse-charge
   mention? It decides the final wording of `legal-mention-not-in-json`.
2. Whether and how to report the three things found in GOBL's ecosystem (the
   undiscounted VAT base, the browser-only npm package, the deprecated CLI).
   Jakub decides and sends anything that leaves this machine.
