import assert from 'node:assert/strict'
import {purchase,readTable,recognise,sheetRows} from '../src/intake.js'
import {analyse,reference,validate} from '../src/monitor.js'
const bill={venue:'West',vendor:'Coffee Roaster',ref:'INV-1',date:'2026-12-11',tax:'ex',source:'Manual',freight:'0',discount:'0',total:'34.00'}
const coffee={item:'Beans',sku:'',size:'1',count:'1',unit:'kg',ordered:'1',price:'34',row:1}
const first=purchase(bill,[coffee],[])
assert.equal(first.lines[0].a,null)
assert.equal(analyse([first])[0].open,false)
assert.equal(reference([first],first.id).lines[0].price,34)
const next={...bill,date:'2026-12-18',ref:'INV-2'}
const second=purchase(next,[{...coffee,size:'900',unit:'g'}],[first])
const history=validate(JSON.parse(JSON.stringify([first,second])))
const f=analyse(history)[0]
assert.equal(f.m.pct.toFixed(1),'11.1')
assert.equal(f.weekly,null)
assert.equal(f.points.length,1)
assert.equal(f.open,true)
assert.equal(purchase({...next,tax:'inc'},[coffee],[first]).lines[0].a,null)
assert.equal(purchase({...bill,venue:'East'},[coffee],[first]).lines[0].a,null)
assert.equal(purchase({...bill,total:'69',freight:'3',discount:'2'},[{...coffee,ordered:'2'}],[]).total,6900)
for(const overrides of [{ref:' inv_1 '},{date:'2026-02-30'},{tax:''},{total:'33.99'},{discount:'-5'},{freight:'1e2'}]){
 assert.throws(()=>purchase({...next,...overrides},[coffee],[first]))
}
for(const overrides of [{size:'0'},{count:''},{unit:'L'},{ordered:'1.2'},{price:'34.001'}]){
 assert.throws(()=>purchase(next,[{...coffee,...overrides}],[first]))
}
const {rows,roles}=sheetRows('item,pack_size,unit,pack_count,pack_price,packs_ordered\nBeans,1,kg,1,34,1')
assert.equal(readTable(rows,roles)[0].ordered,'1')
assert.throws(()=>readTable(rows,roles.map(x=>x==='pack_price'?'':x)))
assert.equal(recognise('Invoice 55\nBeans 1 x 900 g $34.00\nTotal 34')[0].row,2)
console.log('Purchase entry, baseline, totals and duplicate checks passed')

import {xeroBill} from '../src/intake.js'
const headings=['*ContactName','*InvoiceNumber','*InvoiceDate','*Description','*Quantity','*UnitAmount','*TaxType','Currency']
const entry=['Roaster','B-1','15/12/2026','Beans','2.00','34.50','GST on Expenses','AUD']
const mapped=xeroBill([headings,entry])
assert.equal(mapped.items[0].date,'2026-12-15')
assert.equal(mapped.items[0].size,'')
assert.equal(mapped.items[0].ordered,'2')
assert.equal(mapped.ref,'B-1')
for(const [i,x] of [[0,'Other'],[1,'B-2'],[2,'31/02/2026'],[4,'-1'],[5,'3e2'],[6,'Other'],[7,'USD']]){
 const changed=[...entry];changed[i]=x
 assert.throws(()=>xeroBill([headings,entry,changed]))
}

import {receive,withEvent} from '../src/monitor.js'
const order=purchase({...bill,total:'800'},[{...coffee,ordered:'20',price:'40'}],[])
const receipt=(data,received)=>receive(data,order.id,0,{ordered:'20',received,actor:'Reviewer',evidence:'Note '+received})
const pending=receipt([order],'18')
const line=analyse(validate(JSON.parse(JSON.stringify(pending))))[0]
assert.equal(line.receipt.held,8000)
assert.equal(line.open,true)
assert.equal(line.recovery,undefined)
assert.equal(line.weekly,null)
assert.throws(()=>receipt(pending,'18'))
assert.throws(()=>receipt(pending,'-1'))
assert.throws(()=>receipt(pending,'19.5'))
assert.throws(()=>withEvent(pending,order.id,0,{type:'Claim opened',actor:'Reviewer',ref:'DOC',amount:8000,checked:true,due:'2027-01-01'}))
const closed=analyse(receipt(receipt(pending,'19'),'20'))[0]
assert.equal(closed.open,false)
assert.equal(closed.receipt.held,0)
assert.equal(closed.l.receipts.length,3)
assert.equal(closed.claim,null)
assert.equal(closed.recovery,undefined)
assert.equal(closed.r.total,80000)
assert.equal(closed.l.events.length,0)
console.log('F07 split deliveries and zero recovery passed')
const swap=(data,substitution)=>receive(data,order.id,0,{ordered:'20',received:'20',actor:'Buyer',evidence:'Substitution note',substitution})
const heldSwap=swap([order],'pending')
assert.equal(analyse(heldSwap)[0].receipt.pending,true)
assert.throws(()=>swap(heldSwap,''))
const reviewedSwap=analyse(swap(heldSwap,'resolved'))[0]
assert.equal(reviewedSwap.receipt.pending,false)
assert.equal(reviewedSwap.recovery,undefined)
assert.equal(reviewedSwap.l.receipts.length,2)
console.log('Substitution hold and resolution passed')
