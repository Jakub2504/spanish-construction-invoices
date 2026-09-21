# A credit note for work that was not done

A renovation was invoiced in full, but 800.00 of painting was never carried out. The credit note takes that amount off at the same 10%.

**Why a new document.** An issued invoice cannot be edited or deleted. When the base goes down after the invoice was issued, [Real Decreto 1619/2012, art. 15.2](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a15) asks for a corrective invoice that refers to the original, and a credit note is one. The checklist in my post-mortem asks whether your system can issue one at all.

**What GOBL does.** `correct` with `type: credit-note` writes the reference to the original, and the reason, in `preceding`.

**The checker says** nothing. It does not run the 40% check on credit and debit notes: they change only part of an operation, and the limit applies to the whole of it. The conditions on the customer and the dwelling are still checked.
