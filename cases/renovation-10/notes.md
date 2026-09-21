# Renovation at the reduced rate

A kitchen and bathroom renovation in a flat finished in 2004, for a private customer who lives in it. Labour is 6,000.00 and the materials are invoiced at 4,000.00. They cost the contractor 3,200.00, which is 32% of the base.

**The law.** [Ley 37/1992, art. 91.Uno.2.10º](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91) lets the renovation of a dwelling go at 10% when three conditions hold together: the customer is an individual who does not act as a business and uses the dwelling privately, or a community of owners; the dwelling was finished at least two years before the works started; and the materials the contractor supplies cost no more than 40% of the base.

**What VeriFactu receives.** One tax entry: a base of 10,000.00 at 10%, 1,000.00 of VAT, operation class S1. Nothing about the three conditions: the facts stay in the invoice's `meta`, and gobl.verifactu, which writes the record, does not read `meta`.

**What my module got wrong.** I had hardcoded VAT at 21%. A real job showed me that the rate depends on how the quotation splits labour and materials, so it is only known once the quotation is written.

**The checker says** nothing. The facts are declared and they support the rate.
