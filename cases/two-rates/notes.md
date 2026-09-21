# Two VAT rates on one invoice

Renovation labour at 10% (1,000.00) and a washing machine sold on the same invoice at 21% (500.00). The washing machine is not part of the renovation, so its line carries `construction-operation: appliance-sale` and stays out of the 40% check.

**The law.** [Real Decreto 1619/2012, art. 6](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696#a6) asks for the rate or rates applied (6.1.g) and, when an invoice mixes rates, for the base of each rate shown separately (6.2.c).

**What GOBL does.** It breaks the tax down by rate: 100.00 at 10% and 105.00 at 21%, 205.00 of VAT in all.

**What my module got wrong.** When I added a rate column to the lines, a test with these same two lines stored 315.00 of VAT instead of 205.00. The validation dropped the new fields without an error, and the routes still used the old function.

**The checker says** nothing. This case shows what GOBL already gets right.
