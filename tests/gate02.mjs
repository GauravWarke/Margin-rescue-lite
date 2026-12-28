import assert from 'node:assert/strict'
import {purchase,readTable,sheetRows} from '../src/intake.js'
import {validate,analyse} from '../src/monitor.js'
import {translateCSV,parseInvoice} from '../src/core.js'
const meta={venue:'West',vendor:'Roaster',ref:'INV-1',date:'2026-12-11',tax:'ex',source:'CSV',freight:'0',discount:'0',total:'34'}
const item={item:'Beans',sku:'AB',grade:'Dark',size:'1',unit:'kg',count:'1',ordered:'1',price:'34',row:2}
const a=purchase(meta,[item],[])
const next={...meta,ref:'INV-2',date:'2026-12-18'}
const b=purchase(next,[{...item,unit:'g',size:'900'}],[a])
const rows=validate(JSON.parse(JSON.stringify([a,b])))
assert.equal(analyse(rows)[0].m.pct.toFixed(2),'11.11')
assert.throws(()=>purchase({...next,ref:' inv_1 '},[item],rows),/Already saved/)
assert.equal(rows.length,2)
assert.equal(purchase({...next,venue:'East'},[item],rows).lines[0].a,null)
assert.equal(purchase(next,[{...item,grade:'Light'}],[a]).lines[0].a,null)
assert.throws(()=>purchase(next,[{...item,unit:'L'}],[a]))
for(const edit of [x=>x.shift(),x=>x[0].venue='East',x=>x[1].lines[0].a.price=17,x=>x[1].total++,x=>x[1].lines[0].a.row=3]){
 const bad=structuredClone(rows);edit(bad);assert.throws(()=>validate(bad))
}
const base='item,pack_size,unit,pack_count,pack_price,packs_ordered,gst_basis,currency,discount\nBeans,1,kg,1,34,1,ex,AUD,0'
for(const text of [base.replace('AUD','USD'),base.replace('AUD,0','AUD,5')]){
 const {rows,roles}=sheetRows(text)
 assert.throws(()=>readTable(rows,roles))
 assert.throws(()=>translateCSV(rows,roles))
 assert.ok(parseInvoice(text).errors.length)
}
const mixed=sheetRows(base+'\nMilk,1,L,1,2,1,free,AUD,0')
assert.throws(()=>readTable(mixed.rows,mixed.roles),/Split/)
const ok=sheetRows(base)
assert.equal(readTable(ok.rows,ok.roles)[0].tax,'ex')
console.log('Passed duplicate, scope, variant, dimension, 5 restore failures, currency, discount, GST and 11.11% comparator')
