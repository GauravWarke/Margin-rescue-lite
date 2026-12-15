// Synthetic example data. Not real invoices.
export const SAMPLE_OLD = "item,pack_size,unit,pack_count,pack_price\nButter unsalted,5,kg,1,50.00\nPlain flour,25,kg,1,32.50\nCaster sugar,15,kg,1,28.00\nFree range eggs,15,dozen,1,66.00\nFull cream milk,2,L,6,19.80\nThickened cream,1,L,12,54.00\nPouring cream,2,L,1,9.40\nCoffee beans espresso blend,1,kg,1,34.00\nDark chocolate chips,5,kg,1,62.00\nAlmond meal,1,kg,1,14.50\nVanilla extract,1,L,1,48.00\nOlive oil extra virgin,4,L,1,38.00\nSourdough starter culture,500,g,1,12.00\nPaper cups 8oz,1000,each,1,95.00\nLite milk,2,L,6,18.60\n";
export const SAMPLE_NEW = "item,pack_size,unit,pack_count,pack_price\nUnsalted butter,5,kg,1,55.00\nFlour plain,25,kg,1,32.50\nSugar caster,15,kg,1,28.00\nEggs free range,180,each,1,68.40\nMilk full cream,2,L,6,21.00\nCream thickened,1,carton,1,58.00\nCream pouring,2,L,1,9.40\nEspresso blend coffee beans,900,g,1,34.00\nChoc chips dark,5,kg,1,62.00\nAlmond meal,1,kg,1,16.80\nVanilla extract,500,mL,1,26.00\nOlive oil light cooking,4,L,1,31.00\nPaper cups 8oz,1000,each,1,102.00\nOat milk barista,1,L,12,34.80\n";

// Illustrative weekly amounts, expressed in each comparison's display unit.
export const SAMPLE_WEEKLY_USAGE = Object.freeze({
  'Almond meal': 4,
  'Espresso blend coffee beans': 10,
  'Vanilla extract': 1,
  'Unsalted butter': 5
});
