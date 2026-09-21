# Too many materials for the reduced rate

The same kind of job, but the materials cost 4,600.00 of a 10,000.00 base, which is 46%. They are invoiced at 5,000.00; the law looks at what they cost.

**The law.** Condition c) of [Ley 37/1992, art. 91.Uno.2.10º](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a91): the materials must cost no more than 40% of the base. Above that, the work goes at 21%.

**What VeriFactu receives.** The same record as a correct invoice at 10%. Neither VeriFactu nor GOBL can tell the difference, so both accept it.

**The checker says** `SCI-REDUCED-RATE-01`, a warning. Without `materials-cost` it would not guess: it would say it cannot check the limit and show the invoiced share, 50%, instead.
