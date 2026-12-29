import assert from 'node:assert/strict'
import {buildProSummary,priceLiftCents} from '../src/pro-summary.js'
import {purchase} from '../src/intake.js'

const pack=(price,size=1)=>({row:1,item:'Coffee',sku:'C',unit:'kg',count:1,size,price,ordered:1})
const row=(id,day,a,b,usage=10,extras={})=>({
 id,ref:id,venue:'North',vendor:'Mill',date:'2026-12-'+day,created:'2026-12-'+day+'T08:00:00Z',
 tax:'ex',sample:false,lines:[{a,b,usage,events:[]}],...extras
})
const run=(rs,opts={})=>buildProSummary(rs,{venue:'North',weeks:52,...opts})
const ex=(rs,opts)=>run(rs,opts).sections.ex
const line=(rs,opts)=>ex(rs,opts).items[0]
const choose=(key,source,fields={})=>({baselineByEvidence:new Map([[key,{source,confirmed:true,...fields}]])})
const beans=row('b',12,pack(34),pack(34,.9))
const before=structuredClone(beans)
assert.equal(line([beans]).weekly.toFixed(2),'37.78')
assert.equal(line([beans]).invoiceCents,340)
assert.equal(line([beans]).projection.toFixed(2),'1964.44')
assert.deepEqual(beans,before)
const swapped=row('c',12,pack(34),{...pack(34,.9),sku:'X'})
const key=line([swapped]).evidenceKey
assert.equal(line([swapped],choose(key,'comparison')).reason,'unprovenIdentity')
assert.equal(line([swapped],choose(key,'comparison',{equivalenceReason:'Supplier confirmed replacement'})).invoiceCents,340)
const older=row('a',11,pack(10),pack(34))
assert.equal(ex([beans,older]).items.length,1)
assert.equal(line([beans,older]).id,'b')
const conflict=row('c',13,pack(30),pack(38))
const pair=[older,conflict]
const f=line(pair)
assert.equal(f.reason,'baselineConflict')
assert.deepEqual([f.comparison,f.history],[30,34])
const decision=choose(f.evidenceKey,'history',{usage:2})
assert.equal(line(pair,decision).weekly,8)
assert.equal(line(pair,choose(f.evidenceKey,'comparison')).weekly,80)
assert.equal(line(pair,choose(f.evidenceKey,'history')).reason,'confirmUsage')
const unrelated=row('u',10,pack(3),pack(5),1,{vendor:'Other'})
assert.equal(ex([unrelated,...pair],decision).items.find(x=>x.id==='c').weekly,8)
for(const edit of [r=>r.lines[0].b.price++,r=>r.lines[0].b.row++,r=>r.lines[0].b.size++,r=>r.id='replace',r=>r.date='2026-12-10']){
 const corrected=structuredClone(older)
 edit(corrected)
 assert.equal(line([corrected,conflict],decision).reason,'baselineConflict')
}
assert.equal(line([conflict],decision).source,'comparison')
const tie={...older,id:'tie',ref:'tie',created:'2026-12-11T09:00:00+01:00'}
assert.deepEqual(run([older,tie]),run([tie,older]))
assert.equal(line([tie,older]).reason,'ambiguousSequence')
assert.equal(line([tie,older,conflict]).reason,'ambiguousSequence')
const intake=purchase({venue:'North',vendor:'Mill',ref:'new',date:'2026-12-18',tax:'ex',source:'Manual',freight:'0',discount:'0',total:'35.00'},
 [{item:'Coffee',sku:'C',size:'1',count:'1',unit:'kg',ordered:'1',price:'35',row:1}],[])
assert.equal(line([intake]).reason,'missingComparator')
const history=[older,intake],candidate=line(history)
assert.equal(candidate.reason,'confirmHistory')
assert.equal(candidate.comparison,null)
assert.equal(candidate.weekly,null)
assert.equal(line(history,choose(candidate.evidenceKey,'history',{usage:4})).weekly,4)
assert.equal(line([intake],choose(candidate.evidenceKey,'history',{usage:4})).weekly,null)
const mixed=['ex','inc','free','unknown'].map((tax,i)=>row('tax'+i,12,pack(1),pack(11+i),1,{tax}))
const summary=run([...mixed,{...beans,venue:'Elsewhere'},{...beans,sample:true,tax:'example'}])
assert.deepEqual(Object.values(summary.sections).map(s=>s.weekly.net),[10,11,12])
assert.deepEqual(summary.excluded,{unknownTax:1})
assert.equal(run(mixed,{mode:'sample'}).sections.ex.items.length,0)
const fall=row('fall',13,pack(10),pack(7),2,{vendor:'Other'})
const combined=ex([mixed[0],fall])
assert.deepEqual(combined.weekly,{grossRises:10,grossFalls:6,net:4,covered:2})
assert.equal(combined.projection.net,208)
assert.equal(combined.largestRise.id,'tax0')
assert.equal(combined.invoiceCents.net,700)
assert.equal(line([row('half',11,pack(1),pack(1.005))]).invoiceCents,1)
assert.equal(line([row('neg',11,pack(1.005),pack(1))]).invoiceCents,-1)
assert.equal(line([row('missing',11,pack(1),pack(2),null)]).reason,'missingUsage')
assert.throws(()=>run([beans],{weeks:0}))
assert.equal(priceLiftCents(37.78,100),38)
assert.equal(priceLiftCents(.1+.2,3),10)
assert.equal(priceLiftCents(0.00001,10),1)
assert.equal(priceLiftCents(3,0),null)
assert.equal(line([swapped],choose(key,"invalid",{equivalenceReason:"x"})).reason,"unprovenIdentity")
const duplicate=structuredClone(beans)
duplicate.lines.push({...duplicate.lines[0],b:{...pack(4),sku:"Other",item:"Other"}})
assert.equal(line([duplicate]).reason,'ambiguousSequence')
duplicate.lines[1].a={...pack(3),sku:'Other',item:'Other'}
assert.equal(line([duplicate]).reason,"ambiguousLine")

// Gate 08A acceptance matrix
assert.equal(priceLiftCents(12,100),12)
assert.equal(priceLiftCents(12.01,100),13)
assert.equal(priceLiftCents(10000000000000.01,1),1000000000000001)
assert.equal(priceLiftCents(10000000000000.01,100),10000000000001)
assert.equal(line([row('flat',14,pack(34),pack(34))]).weekly,0)
assert.equal(line([beans],{weeks:26}).projection.toFixed(2),'982.22')
assert.equal((line([beans]).unitDelta*.018*1000).toFixed(2),'68.00')
const supplied=row('new',14,{...pack(30),invoiceDate:'2026-12-10'},pack(36))
supplied.lines[0].events.push({type:'Agreement',amount:3200,ref:'Quote1',at:'2026-12-14T12:00:00Z'})
const rs=[older,supplied],pending=line(rs)
assert.deepEqual(run(rs),run([...rs].reverse()))
assert.deepEqual([pending.comparisonDate,pending.historyDate,pending.agreedCents],['2026-12-10','2026-12-11',3200])
assert.deepEqual(pending.scenarios,{usage:10,comparison:60,history:20})
assert.equal(pending.weekly,null)
assert.equal(ex(rs).weekly.covered,0)
assert.equal(ex(rs).invoiceCents.covered,0)
for(const [src,expected] of [['comparison',60],['history',20]]){
 const opts=choose(pending.evidenceKey,src,{usage:10})
 assert.equal(line(rs,opts).weekly,expected)
 for(const change of [x=>x[0].lines[0].b.price++,x=>x[1].lines[0].a.invoiceDate='2026-12-09',x=>x[1].lines[0].b.price++]){
   const edited=structuredClone(rs);change(edited)
   assert.equal(line(edited,opts).reason,'baselineConflict')
 }
}
const unknown=structuredClone(rs)
unknown[1].lines[0].usage=null
assert.equal(line(unknown).scenarios,null)
assert.deepEqual(ex([row('up',12,pack(1),pack(11)),row('down',13,pack(10),pack(3),10,{vendor:'South'})]).weekly,
 {grossRises:100,grossFalls:70,net:30,covered:2})
console.log('Pro summary evidence, coverage, GST and rounding checks passed')
const {separateWeekly,latestRows}=await import('../src/suite.js')
const mixedViews=latestRows([row('x',12,pack(10),pack(11)),row('y',13,pack(10),pack(11.1),10,{tax:'inc'})])
assert.match(separateWeekly(mixedViews),/Excluding GST A\$10\.00/)
assert.match(separateWeekly(mixedViews),/Including GST A\$11\.00/)
assert(!separateWeekly(mixedViews).includes('21.00'))
console.log('Teams and Partners separate GST passed')
