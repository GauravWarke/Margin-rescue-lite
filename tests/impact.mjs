import assert from 'node:assert/strict'
import {compareMatch,parseInvoice,translateCSV,parseCSV,suggestRoles} from '../src/core.js'
import {impact,recipe,evidenceCSV} from '../src/impact.js'
function row(item,price,newPrice,ordered,size=1000){
 const a={item,price,count:1,unit:'g',size:1000}
 return {track:item,m:compareMatch({a,b:{...a,price:newPrice,ordered,size}}),vendor:item}
}
const coffee=row('Coffee',34,34,10,900)
const milk=row('Milk',60,61.80,1000), spice=row('Cinnamon',100,150,1)
const report=impact([spice,milk,coffee,{...milk,reason:'Unconfirmed'},row('Other',1,3,null)])
assert.deepEqual(report.lines.slice(0,3).map(x=>x.cents),[180000,5000,3400])
assert.equal(report.covered,3)
assert.equal(report.top[0],'Milk')
assert.equal(impact([{...coffee,date:'2026-11-01',prior:'2026-12-01'}]).covered,0)
assert.equal(impact([{...coffee,usage:18},{...coffee,usage:30}]).forecasts,1)
assert.equal(impact([row('Flour',5,4,3)]).falls,300)
const c=recipe(coffee.m,18,1,5,1000,60)
assert.equal(c.change.toFixed(3),'0.068')
assert.equal(c.weekly.toFixed(2),'68.00')
assert.equal((c.weekly*52).toFixed(2),'3536.00')
assert.equal(c.target,4.20)
assert.equal(c.margin.toFixed(1),'66.4')
for(const [kind,value] of [['pack_price','34'],['line_total','340'],['unit_price,price_unit','34,kg']]){
 const csv='item,pack_size,unit,pack_count,packs_ordered,'+kind+'\nBeans,1,kg,1,10,'+value
 const rows=parseCSV(csv)
 const line=parseInvoice(translateCSV(rows,suggestRoles(rows[0]))).lines[0]
 assert.equal(line.ordered,10)
 assert.equal(line.price,34)
 assert.ok(parseInvoice(csv.replace(',10,',',-10,')).errors.length)
}
assert.ok(evidenceCSV([[' =1+2']]).startsWith('"\''))
console.log('Impact, coverage, serving, margins and import checks passed')
