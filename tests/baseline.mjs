import assert from 'node:assert/strict'
import {businesses,operations,creditCase} from './businesses.mjs'
import {compareInvoices,rowKey,summarise,recipeCost,quoteVariance} from '../src/core.js'
import {snapshot,validate,analyse} from '../src/monitor.js'
import {SAMPLE_OLD,SAMPLE_NEW,SAMPLE_WEEKLY_USAGE} from '../src/samples.js'

const series=businesses()
assert.equal(new Set(series.map(s=>s.business)).size,5)
// Hand-calculated June to July controls: weekly AUD, annual AUD, change per serving.
const expected = {
  'Clay/Roaster':[37.78,1964.44,0.068],
  'Hill/Mill':[10,520,0.03],
  'River/Dairy':[12,624,0.05],
  'River/Mill':[-4,-208,-0.03],
  'Park/Produce':[-40,-2080,-0.4],
  'North/Dairy':[12,624,0.02],
  'South/Dairy':[0,0,0]
}
const records=[]
for(const {venue,vendor,tax,usage,recipeAmount,bills} of series){
  assert.equal(bills.length,12)
  const key=venue+'/'+vendor
  for(let i=1;i<12;i++){
    const {date,ref,csv}=bills[i]
    const {rows,errors}=compareInvoices(bills[i-1].csv,csv,[tax,tax])
    assert.deepEqual(errors,[],key)
    assert.equal(rows.length,1)
    const row=rows[0],id=rowKey(row), quantities={[id]:usage}
    const decisions={[id]:'confirmed'}
    assert.equal(summarise(rows,{},quantities).impactRows,0)
    assert.equal(summarise(rows,decisions,{}).impactRows,0)
    const result=summarise(rows,decisions,quantities)
    if(row.direction==="same")assert.equal(result.weeklyImpact,0,key)
    assert.equal(result.impactRows,1)
    const [weekly,annual,portion]=i===6?expected[key]:[0,0,0]
    assert.ok(Math.abs(result.weeklyImpact-weekly)<0.005,key)
    assert.ok(Math.abs(result.weeklyImpact*52-annual)<0.005,key)
    const meal=recipeCost([{row,qty:String(recipeAmount)}],'10','0','100')
    assert.ok(Math.abs(meal.delta-portion)<1e-8,key)
    if(venue===creditCase.venue && ref===creditCase.ref){
      const diff=quoteVariance(row,'32.50',String(creditCase.disputedPacks))
      assert.equal(diff.gap,7000)
    }
    records.push(snapshot({venue,vendor,date,ref,sample:false,tax},rows,quantities))
  }
}
const history=validate(JSON.parse(JSON.stringify(records)))
assert.equal(history.length,77)
const results=analyse(history.reverse())
assert.equal(results.length,77)
for(const f of results){
  assert.equal(f.points.length,Number(f.date.slice(5,7))-2)
  assert.ok(f.points.every(p=>p.r.venue===f.r.venue && p.r.vendor===f.r.vendor))
}
assert.ok(results.find(f=>f.r.venue==='Clay'&&f.date==='2025-07-15').tags.includes('Smaller pack, same price'))
assert.throws(()=>validate([...records,{...records[0],id:'duplicate'}]),/Already/)
const tiny='item,pack_size,unit,pack_count,pack_price\nCups,100000,each,1,'
const small=compareInvoices(tiny+'100.00',tiny+'100.01').rows[0]
assert.equal(small.direction,'up')
assert.equal(summarise([small],{[rowKey(small)]:'confirmed'},
  {[rowKey(small)]:100000}).weeklyImpact.toFixed(2),'0.01')
const input=series[0].bills[0].csv
for(const bad of [input.replace('1360.00','1e9'),input.replace(',ex,',',inc,'),input.replace(',40,',',0,')]){
  const res=compareInvoices(input,bad,['ex','ex'])
  assert.ok(res.errors.length)
  assert.equal(res.rows.length,0)
}
const {rows}=compareInvoices(SAMPLE_OLD,SAMPLE_NEW)
const decisions={},quantities={}
for(const r of rows.filter(r=>r.status==='auto'&&r.reliable)){
  decisions[rowKey(r)]='confirmed'
  quantities[rowKey(r)]=SAMPLE_WEEKLY_USAGE[r.b.item]
}
const demo=summarise(rows,decisions,quantities)
assert.deepEqual([demo.compared,demo.up,demo.impactRows,demo.weeklyImpact.toFixed(2),
  (demo.weeklyImpact*52).toFixed(2)],[10,7,4,'55.98','2910.84'])
console.log('Passed: 84 bills, 77 comparisons, venue history, invalid inputs and public demo')

// Fixture consistency only. These are NOT live payroll or partial-credit features.
const months=operations(series)
assert.equal(months.length,72)
for(const {inventory:v} of months)assert.equal(v.opening+v.received-v.used-v.wasted,v.closing)
const jan=months[0]
assert.equal(jan.sales-jan.wages-jan.superExpense-jan.goodsConsumed-jan.otherExpenses,654000)
const c=creditCase
assert.equal(c.promised-c.credits.reduce((n,x)=>n+x.amount,0)-c.refund.amount,c.remaining)
console.log('Fixture controls passed: 72 venue-months, stock balance and A$30 outstanding')
