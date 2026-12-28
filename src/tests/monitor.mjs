import assert from 'node:assert/strict'
import {compareInvoices,productName,rowKey} from '../core.js'
import {snapshot,validate,withEvent,analyse,stats,reference,cents} from '../monitor.js'
const csv=(price,name='Milk',size=1)=>'item,pack_size,unit,pack_count,pack_price\n'+name+','+size+',L,1,'+price
assert.equal(productName('FULL CRM MILK 6X2L'),productName('FC MILK 4 × 3L'))
assert.notEqual(productName('Skim Milk'),productName('FC Milk'))
const meta={venue:'A',vendor:'Local',date:'2026-10-02',ref:'INV-1',sample:false,tax:'ex'}
function purchase(a,b,info={}){
 const {rows,errors}=compareInvoices(a,b,['ex','ex'])
 assert.deepEqual(errors,[])
 assert.equal(rows.length,1)
 return snapshot({...meta,...info},rows,{[rowKey(rows[0])]:10})
}
const one=purchase(csv(2),csv(3))
const first=validate([one])
assert.throws(()=>validate([...first,{...one,id:'other',ref:'inv1'}]),/Already/)
const event=(r,type)=>withEvent(r,one.id,0,{type,amount:cents('2.15'),ref:'Doc1'})
assert.throws(()=>event(first,'Credit received'),/action taken/)
const agreed=event(first,'Agreement')
const previous=reference(agreed,one.id).lines
assert.ok(compareInvoices(previous,csv(5),['ex','inc']).errors.length)
const two=purchase(previous,csv(4),{date:'2026-11-04',ref:'2'})
const all=validate([...agreed,two])
const [f]=analyse(all)
assert.deepEqual(stats(f),[null,3,3,3])
assert.equal(f.consecutive,2)
assert.equal(f.cumulative,100)
assert.equal(f.weekly,10)
assert.equal(f.agreement.amount,215)
assert.ok(f.tags.includes('Above agreed rate'))
for(const change of [{venue:'B'},{tax:'inc'},{vendor:'Other'},{sample:true,tax:'example'}]){
 assert.equal(analyse([one,{...two,...change}])[0].points.length,0)
}
assert.equal(reference([{...one,sample:true,tax:'example'}],one.id),null)
assert.equal(reference(all,two.id).lines.length,1)
const paid=event(event(all,'Action taken'),'Credit received')
assert.equal(analyse(paid)[1].recovery.amount,215)
assert.equal(analyse(paid)[1].open,false)
const updated=withEvent(paid,two.id,0,{type:'Action taken'})
assert.throws(()=>withEvent(updated,two.id,0,{type:'Price corrected',ref:'Doc-1',amount:215}),/already/)
const tampered=structuredClone(paid)
tampered[0].lines[0].events.splice(1,1)
assert.throws(()=>validate(tampered))
assert.throws(()=>validate([{...one,created:0}]))
for(const v of ['0','-1','3.005','NaN','1e2'])assert.throws(()=>cents(v))
console.log('Cost monitor tests passed')
const renamed=structuredClone(one)
renamed.lines[0].a.item='Farm special'
const saved=reference([renamed],renamed.id)
const match=compareInvoices(saved.lines,csv(4,'Farm special'),['ex','ex']).rows[0]
assert.equal(match.status,'needs_check')

const claimStep=(rows,type,ref,more={})=>withEvent(rows,one.id,0,{type:'Claim '+type,actor:'Owner',checked:true,ref,...more})
const promised=claimStep(first,'opened','Confirm1',{amount:8000,due:'2026-10-20'})
const partial=claimStep(promised,'posted','ST1-1',{amount:5000,available:5000})
const balances=(rows,posted,due)=>{
 const f=analyse(validate(JSON.parse(JSON.stringify(rows))))[0]
 assert.deepEqual([f.recovery?.amount||0,f.claim.balance],[posted,due])
}
balances(promised,0,8000)
balances(partial,5000,3000)
assert.throws(()=>claimStep(partial,'posted','st1 1',{amount:100,available:5000}),/already/)
assert.throws(()=>claimStep(partial,'posted','ST2',{amount:3001,available:4000}),/exceeds/)
assert.throws(()=>claimStep(partial,'posted','ST2',{amount:3000,available:2999}),/exceeds/)
const settledCase=claimStep(partial,'posted','ST2',{amount:3000,available:3000})
balances(settledCase,8000,0)
const reopenedCase=claimStep(settledCase,'reversed','ST2',{reason:'Supplier voided'})
balances(reopenedCase,5000,3000)
assert.throws(()=>claimStep(reopenedCase,'reversed','ST2',{reason:'Repeat'}))
balances(claimStep(promised,'rejected','Reply1',{reason:'Split delivery'}),0,0)
console.log('Credit allocation and reversal checks passed')
import {reconcile} from '../monitor.js'
const another=purchase(csv(2),csv(3),{ref:'INV-2',date:'2026-10-03'})
const both=withEvent([...promised,another],another.id,0,{type:'Claim opened',checked:true,actor:'Owner',ref:'Confirm2',due:'2026-10-20',amount:4000})
const statement='supplier,venue,gst,statement_line,credit_aud,case_ref,allocate_aud\nLocal,A,ex,ST-1,90,Confirm1,60\nLocal,A,ex,ST-1,90,Confirm2,30'
const split=reconcile(both,one,statement,'Owner').next
assert.equal(analyse(split).reduce((total,f)=>total+f.claim.balance,0),3000)
assert.throws(()=>reconcile(split,one,statement,'Owner'))
assert.throws(()=>reconcile(both,one,statement+'1','Owner'))
assert.throws(()=>reconcile(both,one,statement.replace(',A,',',B,'),'Owner'))
console.log('Split statement checks passed')

import {reviewHistory} from '../workspace.js'
const extra={...one,id:'other',ref:'INV-2'}
const review=reviewHistory(first,[structuredClone(one),extra])
assert.deepEqual(review.merged,[one,extra])
assert.equal(review.duplicates.length,1)
assert.equal(first.length,1)
for(const clash of [{...extra,ref:'inv1'},{...extra,id:one.id}]){
 const result=reviewHistory(first,[clash])
 assert.equal(result.conflicts.length,1)
 assert.equal(result.merged,null)
}
assert.equal(reviewHistory(first,first).merged,null)
assert.throws(()=>reviewHistory(first,[extra,extra]))
assert.equal(reviewHistory(first,[{...extra,venue:'B',ref:one.ref}]).merged.length,2)
assert.equal(reviewHistory(first,[Object.fromEntries(Object.entries(one).reverse())]).duplicates.length,1)

import {creditHistory,creditTimeline} from '../monitor.js'
const recent={...another,date:'2026-11-01'}
const older=creditHistory([...partial,recent],'A')
assert.equal(older.length,1)
assert.equal(older[0].claim.balance,3000)
assert.equal(creditHistory(partial,'B').length,0)
assert.equal(creditHistory(partial.map(r=>({...r,sample:true})),'A').length,0)
const voided=claimStep(partial,'reversed','ST1-1',{reason:'Voided'})
balances(voided,0,8000)
assert.match(creditTimeline(voided[0].lines[0].events).at(-1),/A\$50.00 · Voided/)
const waived=claimStep(partial,'closed','Delivery2',{reason:'Goods delivered'})
balances(waived,5000,0)
assert.equal(creditHistory(waived,'A')[0].claim.closeReason,'Goods delivered')
assert.throws(()=>claimStep(partial,'closed','Ref',{reason:''}))
assert.throws(()=>claimStep([...promised,...paid.slice(1).map(r=>({...r,lines:r.lines.map(l=>({...l,events:paid[0].lines[0].events}))}))],'posted','Doc1',{amount:215,available:215}),/already|conflict/)
console.log('Gate 08C full history and balance checks passed')
balances(claimStep(waived,'reversed','ST1-1',{reason:'Supplier voided'}),0,8000)
const singleCredit=statement.split('\n')[0]+'\nLocal,A,ex,ST1-1,50,Confirm1,50'
const importedCredit=reconcile(promised,one,singleCredit,'Owner').next
assert.throws(()=>reconcile(importedCredit,one,singleCredit,'Owner'),/already/)
balances(importedCredit,5000,3000)
