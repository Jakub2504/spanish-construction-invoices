# Spanish construction invoices in GOBL

[![tests](https://github.com/Jakub2504/spanish-construction-invoices/actions/workflows/tests.yml/badge.svg)](https://github.com/Jakub2504/spanish-construction-invoices/actions/workflows/tests.yml)

Seven invoices from the Spanish construction trade, written as [GOBL](https://gobl.org) documents, and a small checker for the facts GOBL cannot know.

I started this after a post-mortem of an invoicing module I built for my family's construction company ([the article](https://jakub-wysocki-cv.netlify.app/articles/immutable-is-a-property-of-a-document.html)). Two of the bugs I found were about VAT in construction work, and I wanted to see how the same cases look in GOBL and what is still left to check.

## The problem in one example

A kitchen renovation for a private customer can be invoiced at 10% or at 21%, and nothing on the invoice tells you which one is right. [Ley 37/1992, art. 91.Uno.2.10º](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91) allows 10% only when the customer is a community of owners or an individual who uses the flat privately, the flat was finished at least two years before the works started, and the materials cost no more than 40% of the base.

GOBL builds a correct document with whatever rate you give it, and VeriFactu accepts the record even when the rate is wrong. The AEAT's [FAQ for VeriFactu developers](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf) uses this exact mistake, a 10% that should have been 21%, as its example of a record that only a corrective invoice can fix.

So the checker does not choose the rate. It reads the facts you declare in the invoice's `meta` and tells you when they do not support the rate, or when they are missing.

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

Each folder has the source invoice (`invoice.json`), what GOBL built from it (`built.json`), what the checker should find (`findings.json`) and a short note with the law behind it. The two corrections also have the `correction.json` they were made with.

## Try it

You need Node.js 22 or later. There is nothing to install.

```bash
node bin/check.mjs cases/materials-over-40/built.json
```

```
cases/materials-over-40/built.json
  warn     SCI-REDUCED-RATE-01  reduced-rate-material-share
           Materials cost 46.00% of the operation's base. The reduced rate for a renovation allows 40% at most.
           at $.lines[1].item.meta.materials-cost
           Ley 37/1992, art. 91.Uno.2.10º  https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91

1 warning, 0 unknown
```

It takes a built GOBL invoice, or an envelope with one inside. The paths in the findings start at the invoice, even when it comes in an envelope.

It exits with 1 when there is a warning and 0 when there is none. It exits with 2 when it cannot read the file or the file is not a built GOBL invoice, and also when you call it the wrong way. Add `--json` to get the findings as JSON.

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

## The checks

| Code | Can give | Looks for |
|---|---|---|
| `SCI-REDUCED-RATE-01` | warn, unknown | materials that cost more than 40% of the base |
| `SCI-REDUCED-RATE-02` | warn, unknown | a flat finished less than two years before the works started |
| `SCI-REDUCED-RATE-03` | warn, unknown | a customer who is a business, or an individual who does not use the flat privately |
| `SCI-REDUCED-RATE-04` | unknown | reduced VAT without a valid `construction-work` |
| `SCI-REVERSE-CHARGE-01` | warn | reverse charge on work or for a customer that it does not cover |
| `SCI-REVERSE-CHARGE-02` | unknown | reverse charge without the facts that decide whether it applies |
| `SCI-MENTION-01` | unknown | reverse charge without the "inversión del sujeto pasivo" note in the JSON |
| `SCI-DISCOUNT-01` | warn | an invoice-level discount that does not name VAT |

A warning means the facts you declared go against what the invoice does. `unknown` means a fact the check needs is missing or not valid, so it cannot tell either way. The message names that fact, and gives its value if it has one. Only warnings change the exit code.

The first three checks only run on a renovation that has reduced VAT on a line of the job. A line with another `construction-operation`, such as an appliance sale, is not part of the job: the 40% leaves it out, and reduced VAT on it does not start these checks. A line whose operation is not valid could be part of the job, so the 40% check gives `unknown`. That check also skips credit and debit notes, because they change only part of a job. If the invoice has no construction facts at all, only `SCI-DISCOUNT-01` runs, and the report says so.

## What GOBL already does

GOBL core v0.505.0 already does these, so the checker does not repeat them:

- It breaks VAT down by rate: 1,000.00 at 10% and 500.00 at 21% give 205.00 of VAT.
- A line with the `reverse-charge` key gets zero VAT and VeriFactu's operation class S2, also between two Spanish companies.
- It rejects a corrective invoice without the tax data of the original. The `correct` operation with `copy_tax` adds it.

## Found on the way

- An invoice-level discount that does not say which tax it applies to comes off the total but not off the VAT base. In `general-discount` that means 105.00 of VAT too much, and GOBL gives no warning.
- GOBL does not add "inversión del sujeto pasivo" when it builds a document, and the code of gobl.verifactu and gobl.html did not write it either in September 2026. Whatever prints the invoice has to add it.
- The npm package `@invopop/gobl-worker` only runs in a browser. In Node it fails with `Worker is not defined`. And `go install github.com/invopop/gobl.cli/cmd/gobl@latest` still installs a CLI pinned to GOBL v0.82, with no warning. What works today is `go install github.com/invopop/gobl.dev/cmd/gobl@latest`, or the public API at `https://gobl.dev/v0`.

## What it does not do

- It is not tax advice. It checks whether the facts you declare support what the invoice claims. It cannot know whether those facts are true.
- It never changes a document.
- It does not cover new-build housing, protected housing, progress billing, retentions, or a job invoiced across several invoices, because the 40% applies to the whole job.

## If this lived inside GOBL

This is only a sketch, and nobody at Invopop has agreed to it.

- The facts would become the extensions of an addon, say `es-construction-v1`, declared with `cbc.Definition` the way `es-verifactu-v1` declares its own. Invoice facts would go in `tax.ext`, which GOBL applies to the invoice as a whole, and item facts in `item.ext`.
- GOBL's rules pass or fail, with no warnings. Only the clear contradictions could become GOBL rules, such as a declared materials cost above 40% with the reduced rate. The `unknown` findings would stay outside GOBL, as tooling.
- Extension values in GOBL are usually short codes, like `S2`. Whether a date or an amount belongs in an extension is the first thing I would ask the people who maintain GOBL.

## Rebuilding the cases

`npm run build:cases` rebuilds every `built.json`. It uses a local GOBL CLI with core v0.505.0 or later when it finds one (in `GOBL_CLI`, on the PATH or in Go's bin folder), and the public API otherwise. The GOBL version it used goes into `cases/manifest.json`.

## How it is made

It's plain JavaScript, typed with the types GOBL publishes in `@invopop/gobl` and checked by TypeScript. The tests use `node:test`, and Biome formats the code. There are no runtime dependencies, and `npm run verify` runs every check on Node 22 and 24.

I built this with Claude, an AI assistant. It wrote most of the code and the tests, and we checked every rule against the law and against GOBL itself.

## Licence

Apache-2.0, the same as GOBL. If you work on invoicing in Spain and something here is wrong, I'd like to hear about it.
