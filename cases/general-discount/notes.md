# A discount that does not lower the VAT

Maintenance work for a business: 10,000.00 at 21%, with a 5% discount agreed on the invoice. The discount does not say which tax it applies to.

**The law.** [Ley 37/1992, art. 78.Tres.2º](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740#a78) leaves out of the taxable base the discounts granted at the time of the operation. The VAT should be 21% of 9,500.00, that is 1,995.00.

**What GOBL does.** It takes the discount off the total but not off the VAT base, because the discount declares no tax. The invoice comes out with 2,100.00 of VAT, 105.00 too much, and no warning. Adding `"taxes": [{ "cat": "VAT", "rate": "general" }]` to the discount brings it to 1,995.00.

**The checker says** `SCI-DISCOUNT-01`, a warning. This invoice declares no construction facts, so the checker also says it only ran the checks that need none.
