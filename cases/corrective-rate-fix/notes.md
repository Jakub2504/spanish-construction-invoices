# Correcting a 10% that should have been 21%

The invoice in `invoice.json` went out at 10%, but its materials cost 46% of the base. `correction.json` replaces it with a corrective invoice at 21%. Before the correction, the invoice has the same facts and lines as the `materials-over-40` case.

**The law.** An issued invoice cannot just be edited. When the VAT charged was wrong, [Real Decreto 1619/2012, art. 15.2](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a15) asks for a corrective invoice. The AEAT's [FAQ for VeriFactu developers](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf) (version 1.3, 4 December 2025, clarification 17) uses this very mistake as its example: the record is accepted, the wrong rate stays on it, and only a corrective invoice fixes it.

**What GOBL does.** It rejects a corrective invoice without the tax data of the original (`GOBL-ES-VERIFACTU-BILL-INVOICE-03`). The `correct` operation with `copy_tax: true` copies the original totals, the wrong 10% included, into `preceding`. The new lines then go at 21%.

**Worth knowing.** `correct` keeps the invoice's `meta` and the facts on the lines. The new document has no uuid and no code, and it is dated today unless you pass a date. `correction.json` sets all three, so the case builds the same way every time.

**The checker says** nothing: the corrective invoice no longer claims the reduced rate.
