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
