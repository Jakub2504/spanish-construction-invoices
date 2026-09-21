# A subcontractor under reverse charge

A subcontractor invoices the main contractor 18,000.00 for the concrete structure of a new block of flats. No VAT is charged: the main contractor accounts for it.

**The law.** [Ley 37/1992, art. 84.Uno.2º.f](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a84) moves the VAT to the customer for works of urbanisation, construction or rehabilitation of buildings contracted between the developer and the contractor, and also when the customer is the main contractor or another subcontractor. [Real Decreto 1619/2012, art. 6.1.m](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a6) asks for the mention "inversión del sujeto pasivo" on the invoice.

**What VeriFactu receives.** Operation class S2 and a quota of zero. GOBL sets both from the `reverse-charge` key on the line, and it does not check where the customer is, so this domestic case works.

**What my module got wrong.** A boolean, `aplica_iva`, recorded whether VAT applied but not why. It could not tell reverse charge from an exemption, so it could not print the mention. A test request marked as reverse charge stored 210.00 of VAT instead of zero.

**The checker says** `SCI-MENTION-01`, as unknown. GOBL does not add the mention when it builds a document, and the code of gobl.verifactu and gobl.html did not write it either in September 2026, so whatever prints the invoice has to add it.
