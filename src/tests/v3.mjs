import {profiles} from '../workspace.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parseCSV} from '../core.js'
const src=fs.readFileSync('app.js','utf8')
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
Function('profiles','assert','parseCSV',part('const price=c=>','const field=(label')+part('function pack(){','const action=(i')+part('function processRows','function wireImport')+part('function sheet(raw)',"$('pasteRun')")+ `
stock=processRows('item,quantity,total cost,unit,min\\nMilk,2000,6,mL,300','opening').next[0]
items=[{name:'Latte',parts:[[0,200]],p:400}]
const b=processRows('item\\tqty\\tunit price\\nLatte\\t3\\t4.50','sales')
assert.equal(processRows('Item,Items Sold,Net Sales\\nLatte,3,13.50','net').next[2][0].sale,1350)
assert.equal(b.next[0][0].q,1400);assert.equal(b.next[2][0].sale,1350);assert.equal(b.next[2][0].cost,180)
assert.equal(stock[0].q,2000)
for(const row of ['Latte,30,4','Latte,1,4e2','Latte,1,','Latte,1,3\\nLatte,1,4','Latte,1,3\\nX,1,4'])assert.throws(()=>processRows('item,qty,unit price\\n'+row,'sales'))
assert.equal(stock[0].q,2000)
assert.equal(processRows('item,qty,total cost,unit\\nMilk,100,1,mL','delivery').next[0][0].q,2100)
assert.throws(()=>processRows('item,qty,total cost,unit\\nMilk,100,1,g','delivery'))
`)(profiles,assert,parseCSV)
console.log('Bulk import checks passed')
const pricing=Function(part('function planPrice','function updatePlan')+'return planPrice')()
const sample=pricing(['6.07','10','15','12','3','30','100'])
assert.equal(sample.floor,1518);assert.equal(sample.weekly,9300);assert.equal(sample.margin,9.3)
assert.throws(()=>pricing(['1','2','80','1','1','30','1']))
assert.throws(()=>pricing(['1e2','2','0','1','1','30','1']))
console.log('Pricing checks passed')
const match=Function(part('const intents=[','const chat=el')+'return classify')()
for(const [question,id] of [['Where do I see invoice results?',12],['Where can I check my profit?',13],['How do I import sales?',16],['Where is my shift log?',18],['How do I compare invoices?',3],['Check a quote',14]])assert.equal(match(question),id)
console.log('Guide checks passed')
assert.equal(match('How do I import my sales?'),16)

const {compareCafeCoffee} = await import('../core.js');
const coffee = {drink:'Flat white',size:'250 mL',nameA:'First Café',nameB:'Second Café',priceA:'4.95',priceB:'5.25',scoreA:'',scoreB:'5'};
const coffeeComparison = compareCafeCoffee(coffee);
assert.equal(coffeeComparison.difference,30);
assert.equal(coffeeComparison.cheaper,0);
assert.equal(coffeeComparison.cafes[0].score,null);
assert.equal(coffeeComparison.cafes[1].score,5);
assert.equal(compareCafeCoffee({...coffee,priceA:'5.25'}).cheaper,null);
for (const bad of [{priceA:'4.955'},{priceB:'1e2'},{priceB:'0'},{size:' '},{scoreB:'6'}]) {
  assert.throws(() => compareCafeCoffee({...coffee,...bad}));
}
console.log('Café price and taste checks passed');

// Margins uses the current invoice total, independent of the standalone calculator.
{
  const fields = {}
  const field = id => fields[id] ??= {value:'', textContent:''}
  const update = Function('$','state',part('function updateOffset(', "$('offsetFields').oninput") +
    'return updateOffset')(field,{sample:true})
  field('weeklyTotal').textContent = 'A$55.98 extra per week'
  field('annual').textContent = 'Estimated A$2,910.84 extra per year'
  field('offsetItem').value = 'latte'
  const run = (units, weeklyImpact, impactRows=4) => {
    field('offsetUnits').value = units
    update({weeklyImpact, impactRows})
    return field('offsetAction').textContent
  }
  assert.match(run('500',55.97777778), /latte by A\$0\.12/)
  assert.equal(field('offsetTotal').textContent,field('weeklyTotal').textContent)
  assert.equal(field('offsetBasis').textContent,field('annual').textContent)
  assert.match(run('100',37.08888889), /A\$0\.38/)
  assert.match(run('500',50), /A\$0\.10/)
  for(const units of ['','0','1.5','-5','1e3']) assert.match(run(units,50),/positive whole/)
  for(const total of [0,-5]){
    assert.equal(run('500',total),'')
    assert.equal(field('offsetFields').hidden,true)
  }
  assert.equal(run('500',0,0),'')
  assert.equal(field('offsetFields').hidden,true)
  console.log('Invoice to Margins checks passed')
}
