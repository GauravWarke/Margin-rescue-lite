// Phase 8A. Pure selector for saved monitor records. Tour data stays in suite.js.
import {analyse, clean, validate} from './monitor.js'
import {compareMatch} from './core.js'
import {difference} from './impact.js'

const bases=['ex','inc','free']
const validUsage=n=>Number.isFinite(n)&&n>0&&n<=1e9
const compare=(a,b)=>a<b?-1:a>b?1:0
const sameTime=(a,b)=>a.date===b.date&&a.r.created===b.r.created
const count=(obj,key)=>{obj[key]=(obj[key]||0)+1}
// Positive weekly AUD exposure divided across one item's weekly sales.
export function priceLiftCents(weekly,sales){
 if(!Number.isFinite(weekly)||weekly<0||!Number.isSafeInteger(sales)||sales<=0)return null
 // Divide exact invoice cents before rounding up. A relative epsilon can erase whole cents.
 const invoice=Math.round(weekly*100)
 if(Number.isSafeInteger(invoice)&&invoice/100===weekly){
   const units=BigInt(sales)
   return Number((BigInt(invoice)+units-1n)/units)
 }
 const raw=weekly/sales*100
 const cents=Math.max(weekly>0?1:0,Math.ceil(raw-Math.min(1e-8,8*Number.EPSILON*raw)))
 return Number.isSafeInteger(cents)?cents:null
}
const evidence=f=>{
 const {r,l}=f
 const pack=p=>p&&[p.row,p.item,p.sku,p.grade,p.count,p.size,p.unit,p.ordered,p.price,p.invoiceDate]
 return [r.id,r.ref,r.date,r.created,r.tax,r.sample,clean(r.venue),clean(r.vendor),
   l.priorRef,l.priorDate,pack(l.a),pack(l.b),l.usage,l.revisions]
}
function equivalent(a,b){
 return clean(a.grade||'')===clean(b.grade||'')&&a.sku===b.sku&&
   (a.sku!==''||clean(a.item)===clean(b.item))
}
function totals(){
 return {grossRises:0,grossFalls:0,net:0,covered:0}
}
function add(t,n){
 if(n===null)return
 t.covered++
 t.grossRises+=Math.max(n,0)
 t.grossFalls+=Math.max(-n,0)
 t.net=t.grossRises-t.grossFalls
}
function section(){
 return {items:[],weekly:totals(),projection:totals(),invoiceCents:totals(),excluded:{},largestRise:null}
}

// Confirmations are supplied by the caller, in memory, using the exact returned key.
// {confirmed:true,source:'history'|'comparison',usage?,equivalenceReason?}
export function buildProSummary(records,{venue,mode='owner',weeks=1,baselineByEvidence=new Map()}={}){
 if(typeof venue!=='string'||!venue.trim()||!['owner','sample'].includes(mode)||
    !Number.isInteger(weeks)||weeks<1||weeks>52||!(baselineByEvidence instanceof Map))
   throw new TypeError('Check venue, mode, weeks and evidence map')
 const scoped=records.filter(r=>r.sample===(mode==='sample')&&clean(r.venue)===clean(venue))
 const sections=Object.fromEntries(bases.map(t=>[t,section()]))
 const review=[],excluded={}
 const usable=[]
 for(const r of scoped){
   if(!bases.includes(r.tax)){
     for(const l of r.lines){
       review.push({id:r.id,row:l.b.row,reason:'unknownTax'})
       count(excluded,'unknownTax')
     }
   }else usable.push(r)
 }
 // The monitor reserves "example" for its sample records. Never infer their GST.
 validate(usable)
 const ordered=usable.map(r=>({...r,created:new Date(r.created).toISOString()}))
   .sort((a,b)=>compare(a.id,b.id))
 const tracks=new Map()
 for(const f of analyse(ordered)){
   if(!tracks.has(f.track))tracks.set(f.track,[])
   tracks.get(f.track).push(f)
 }
 for(const track of tracks.values()){
   const [latest,prior,older]=track
   const {r,l,m}=latest
   const s=sections[r.tax]
   const item={pack:{size:l.b.size,count:l.b.count,unit:l.b.unit,price:l.b.price},id:r.id,row:l.b.row,item:l.b.item,supplier:r.vendor,date:r.date,ref:r.ref,
     unit:m.displayUnit,current:m.unitB,comparison:l.a?m.unitA:null,
     history:prior?.m.unitB??null,historyRef:prior?.r.ref??null,historyDate:prior?.date??null,
     comparisonDate:l.priorDate||l.a?.invoiceDate||null,scenarios:null,
     agreedCents:latest.agreement?.amount??null,agreementRef:latest.agreement?.ref??null,
     evidenceKey:null,baseline:null,weekly:null,invoiceCents:null,reason:null}
   item.lookback=[30,90,365].map(days=>{
     const cutoff=Date.parse(r.date)-days*86400000
     const observations=track.slice(1).filter(f=>Date.parse(f.r.date)>=cutoff&&f.r.date<r.date&&f.m.displayUnit===item.unit)
     const first=observations.at(-1)
     return first?{days,date:first.r.date,ref:first.r.ref,rate:first.m.unitB}:null
   }).filter(Boolean)
   s.items.push(item)
   function exclude(reason){
     item.reason=reason
     count(s.excluded,reason)
     count(excluded,reason)
     review.push({id:r.id,row:l.b.row,reason})
   }
   if(latest.receipt?.pending||prior?.receipt?.pending){exclude('deliveryPending');continue}
   if(prior&&(sameTime(latest,prior)||(older&&sameTime(prior,older)))){
     exclude('ambiguousSequence');continue
   }
   if([latest,prior].some(f=>f&&f.r.lines.filter(x=>x.b.row===f.l.b.row).length!==1)){
     exclude('ambiguousLine');continue
   }
   const date=l.priorDate||l.a?.invoiceDate
   if(date&&date>=r.date){exclude('invalidDate');continue}
   if(!l.a&&!prior){exclude('missingComparator');continue}
   item.evidenceKey=JSON.stringify([evidence(latest),prior?evidence(prior):null])
   const choice=baselineByEvidence.get(item.evidenceKey)
   const source=choice?.confirmed===true&&['history','comparison'].includes(choice.source)?choice.source:null
   const conflict=l.a&&prior&&Math.abs(m.unitA-prior.m.unitB)>8*Number.EPSILON*Math.max(m.unitA,prior.m.unitB)
   if(!l.a&&source!=='history'){exclude('confirmHistory');continue}
   if(conflict&&!source){
     // Preview alternatives only for like-for-like goods. Neither contributes to totals.
     if(validUsage(l.usage)&&equivalent(l.a,l.b)&&equivalent(prior.l.b,l.b)){
       const saved=compareMatch({a:prior.l.b,b:l.b})
       const comparison=(m.unitB-m.unitA)*l.usage
       const history=(saved.unitB-saved.unitA)*l.usage
       if(saved.reliable&&Number.isFinite(comparison)&&Number.isFinite(history))
         item.scenarios={usage:l.usage,comparison,history}
     }
     exclude('baselineConflict');continue
   }
   const history=source==='history'
   const a=history?prior?.l.b:l.a
   if(!a){exclude('missingComparator');continue}
   const documented=source&&typeof choice.equivalenceReason==='string'&&choice.equivalenceReason.trim()
   if(!equivalent(a,l.b)&&!documented){
     exclude('unprovenIdentity');continue
   }
   const match=compareMatch({a,b:l.b})
   if(!match.reliable){exclude('incompatibleUnits');continue}
   const usage=history?choice.usage:l.usage
   if(history&&!validUsage(usage)){exclude('confirmUsage');continue}
   if(documented)item.equivalenceReason=choice.equivalenceReason.trim()
   item.source=history?'history':'comparison'
   item.baseline=match.unitA
   item.changePct=match.pct
   item.unitDelta=match.unitB-match.unitA
   if(l.b.ordered){
     item.invoiceCents=difference(match)
     if(item.invoiceCents===null)throw new RangeError('Invoice exceeds safe cents')
     add(s.invoiceCents,item.invoiceCents)
   }
   if(!validUsage(usage)){exclude('missingUsage');continue}
   item.usage=usage
   item.weekly=item.unitDelta*usage
   item.projection=item.weekly*weeks
   add(s.weekly,item.weekly)
   add(s.projection,item.projection)
   if(item.weekly>0&&(!s.largestRise||item.weekly>s.largestRise.weekly))s.largestRise=item
 }
 for(const s of Object.values(sections)){
   for(const key of ['grossRises','grossFalls','net']){
     if(!Number.isSafeInteger(s.invoiceCents[key])||!Number.isFinite(s.projection[key]))throw new RangeError('Unsafe total')
   }
 }
 review.sort((a,b)=>compare(a.id,b.id)||a.row-b.row)
 return {venue,mode,weeks,sections,review,excluded}
}
