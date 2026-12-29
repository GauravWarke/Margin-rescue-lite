// Local, confirmed observations. Derived figures are recomputed, never imported.
import {parseCSV,normaliseQuantity,compareMatch,rowKey} from './core.js'
export const clean = s => s.trim().toLowerCase().replace(/\s+/g,' ')
const key = (...parts)=>JSON.stringify(parts)
const group = r=>key(r.sample,clean(r.venue),clean(r.vendor),r.tax)
const ref = s=>clean(s).replace(/[\s._-]/g,'')
const validText=(s,n=100)=>typeof s==='string' && s.length<=n && !!ref(s)
const check=(ok,msg='Invalid price history file.')=>{if(!ok)throw Error(msg)}
export const stages=['Detected','Reviewed','Confirmed','Action taken','Unresolved','Legitimate change','Rejected','Closed']
export const kinds=['Credit received','Price corrected']
const closed=['Legitimate change','Rejected','Closed']
const same=(a,b)=>Math.abs(a-b)<1e-9
export function cents(s){
 check(/^\d{1,8}(?:\.\d{1,2})?$/.test(s)&&Number(s)>0,'Enter a positive AUD amount with up to two decimals.')
 const [a,b='']=s.split('.')
 return Number(a)*100+Number(b.padEnd(2,'0'))
}
function pack(l){
 const {item,row,count,size,unit,price,ordered,sku}=l
 return {item,row,count,size,unit,price,grade:l.grade||'',invoiceDate:l.invoiceDate||null,ordered:ordered??null,sku:sku||''}
}
export function snapshot(meta,rows,usage){
 return {...meta,id:crypto.randomUUID(),created:new Date().toISOString(),lines:rows.map(r=>({
   a:pack(r.a),b:pack(r.b),priorRef:r.a.reference||null,usage:usage[rowKey(r)]??null,events:[]
 }))}
}
// Replay the event log on restore as well as on each owner-confirmed update.
function creditCase(events,date){
 let claim=null
 for(const e of events){
  if(!e.type.startsWith('Claim ')){
   check(!claim,'Use the case controls for an existing claim.')
   continue
  }
  check(validText(e.actor,60)&&validText(e.ref)&&e.checked===true,'Confirm the evidence and enter your name and reference.')
  if(e.type==='Claim opened'){
   check(!claim&&e.amount&&/^\d{4}-\d{2}-\d{2}$/.test(e.due)&&e.due>=date&&Number.isFinite(Date.parse(e.due))&&new Date(e.due).toISOString().slice(0,10)===e.due,'Check the amount and due date against the invoice.')
   claim={...e,posted:0,active:new Map(),used:new Set(),rejected:false}
   continue
  }
  check(claim&&(!claim.rejected||e.type==='Claim reversed'))
  const id=ref(e.ref)
  if(e.type==='Claim posted'){
   check(!claim.used.has(id),'Statement line already recorded.')
   check(e.amount&&Number.isSafeInteger(e.available)&&e.available<=9999999999&&e.amount<=e.available&&e.amount<=claim.amount-claim.posted,'Allocation exceeds the statement credit or outstanding balance.')
   claim.active.set(id,e);claim.used.add(id);claim.posted+=e.amount
  }else{
   check(validText(e.reason,160)&&e.amount===undefined,'Enter a reason.')
   if(e.type==='Claim reversed'){
    check(claim.active.has(id),'Select an active statement line.')
    claim.rejected=false;delete claim.closeReason
    claim.posted-=claim.active.get(id).amount
    claim.active.delete(id)
   }else{
    check(e.type==='Claim closed'||(e.type==='Claim rejected'&&!claim.posted),'Reverse posted amounts before rejecting.')
    claim.closeReason=e.reason
    claim.rejected=true
   }
  }
 }
 if(claim)claim.balance=claim.rejected?0:claim.amount-claim.posted
 return claim
}
export const documentKey=r=>key(r.sample,clean(r.venue),clean(r.vendor),ref(r.ref))
// Receipt evidence is independent of the claim ledger. Counts are cumulative.
export function delivery(line){
 const log=line.receipts
 if(log===undefined)return null
 check(Array.isArray(log)&&log.length>0&&log.length<=100,'Check the delivery history.')
 let previous
 for(const entry of log){
   const {ordered,received,actor,evidence,at}=entry
   check(Number.isSafeInteger(ordered)&&ordered>0&&ordered<=999999&&Number.isSafeInteger(received)&&received>=0&&received<=999999,'Enter whole packs ordered and received, including earlier deliveries.')
   check(validText(actor,60)&&validText(evidence,100)&&typeof at==='string'&&Number.isFinite(Date.parse(at)),'Enter the reviewer and delivery reference.')
   check(entry.substitution===undefined||['pending','resolved'].includes(entry.substitution),'Invalid substitution status.')
   check((entry.substitution==='resolved')===(previous?.substitution==='pending'&&entry.substitution!=='pending'),'Confirm the substitution review.')
   check(!previous||(previous.ordered===ordered&&(previous.received<received||previous.received===received&&entry.substitution==='resolved')&&Date.parse(previous.at)<=Date.parse(at)),'Enter the new total received after this delivery.')
   previous=entry
 }
 const billed=line.b.ordered
 const missing=Math.max(0,billed-previous.received)
 return {...previous,billed,missing,held:missing*Math.round(line.b.price*100),pending:previous.substitution==="pending"||previous.received!==billed||previous.ordered!==billed}
}
export function receive(records,id,index,fields){
 const next=structuredClone(records),r=next.find(x=>x.id===id),line=r?.lines[index]
 check(r?.intake&&line&&!r.sample&&(!line.receipts||delivery(line).pending),'Choose an unchecked or pending purchase.')
 check(/^[1-9]\d{0,5}$/.test(fields.ordered)&&/^(0|[1-9]\d{0,5})$/.test(fields.received),'Enter whole pack counts, including zero if nothing arrived.')
 ;(line.receipts??=[]).push({...(fields.substitution?{substitution:fields.substitution}:{}),ordered:Number(fields.ordered),received:Number(fields.received),actor:fields.actor.trim(),evidence:fields.evidence.trim(),at:new Date().toISOString()})
 return validate(next)
}
export function validate(records){
 check(Array.isArray(records)&&records.length<=500)
 const ids=new Set(),docs=new Set(),benefits=new Set(),statements=new Map()
 let count=0
 for(const r of records){
  check(typeof r.created==='string'&&Number.isFinite(Date.parse(r.created))&&validText(r.id)&&!ids.has(r.id)&&validText(r.venue,60)&&validText(r.vendor,60)&&validText(r.ref,80)&&
    typeof r.sample==='boolean'&&(r.sample?r.tax==='example':['ex','inc','free'].includes(r.tax))&&
    /^\d{4}-\d\d-\d\d$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&new Date(r.date).toISOString().slice(0,10)===r.date&&
    Array.isArray(r.lines)&&r.lines.length>0&&r.lines.length<=300,'Check venue, supplier, invoice reference, date and GST.')
  if(r.intake){
    check(!r.sample&&r.currency==='AUD'&&validText(r.source,20)&&[r.subtotal,r.total,r.freight,r.discount].every(n=>Number.isSafeInteger(n)&&n>=0))
    check(r.total>0&&r.discount<=r.subtotal&&r.total===r.subtotal+r.freight-r.discount&&r.lines.reduce((n,l)=>n+Math.round(l.b.price*100)*l.b.ordered,0)===r.subtotal,'Check saved invoice totals.')
  }
  ids.add(r.id)
  const doc=documentKey(r)
  check(!docs.has(doc),'Already saved this invoice reference for this venue and supplier.')
  docs.add(doc)
  const products=new Set()
  for(const l of r.lines){
   check(++count<=10000,'History limit reached. Export your records before clearing.')
   if(r.intake)check(Number.isSafeInteger(l.b.ordered)&&l.b.ordered>0&&(!l.a||(/^\d{4}-\d\d-\d\d$/.test(l.priorDate)&&Number.isFinite(Date.parse(l.priorDate))&&l.priorDate<r.date)))
   if(l.a===null)check(r.intake===true&&!r.sample&&l.usage===null&&l.events.length===0)
   for(const p of l.a===null?[l.b]:[l.a,l.b]){
    check((p.grade===undefined||typeof p.grade==='string'&&p.grade.length<=80)&&(!p.invoiceDate||/^\d{4}-\d\d-\d\d$/.test(p.invoiceDate)&&Number.isFinite(Date.parse(p.invoiceDate))))
    check(validText(p.item,500)&&validText(p.unit,30)&&typeof p.sku==='string'&&p.sku.length<=100&&
      Number.isSafeInteger(p.row)&&p.row>0&&Number.isSafeInteger(p.count)&&
      (p.ordered===null||Number.isSafeInteger(p.ordered)&&p.ordered>0)&&normaliseQuantity(p).ok)
   }
   const m=compareMatch(l.a===null?{a:l.b,b:l.b}:l)
   check(m.reliable&&m.unitA>0&&m.unitB>0&&Number.isFinite(m.pct)&&Number.isFinite(m.unitB)&&Number.isFinite(m.unitA)&&
     (l.usage===null||Number.isFinite(l.usage)&&l.usage>0&&l.usage<=1e9))
   const product=key(clean(l.b.grade||''),l.b.sku?'sku:'+l.b.sku:'item:'+clean(l.b.item))
   check(!products.has(product),'Repeated product. Check the invoice lines.')
   products.add(product)
   if(l.priorRef!=null)check(validText(l.priorRef,80))
   if(l.revisions!==undefined)check(Array.isArray(l.revisions)&&l.revisions.length<=100&&l.revisions.every(e=>validText(e.reason,160)&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&Number.isFinite(e.price)&&e.price>0&&(e.ordered===null||Number.isSafeInteger(e.ordered)&&e.ordered>0)&&(e.usage===null||Number.isFinite(e.usage)&&e.usage>0)))
   check(Array.isArray(l.events)&&l.events.length<500)
   let verified=false,status='Detected'
   for(const e of l.events){
    check(e.amount===undefined||Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=9999999999&&validText(e.ref))
    check(typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&!verified)
    if(e.type==='Claim posted'){
      const id=key(r.sample,clean(r.vendor),ref(e.ref))
      const line=statements.get(id)||{scope:group(r),amount:e.available,used:0}
      check(!benefits.has(id)&&line.scope===group(r)&&line.amount===e.available,'Statement reference or value conflicts with saved history.')
      statements.set(id,line)
    }else if(e.type==='Claim opened'){
      const doc=key(r.sample,clean(r.vendor),ref(e.ref))
      check(!statements.has(doc)&&!benefits.has(doc),'This supplier reference has already been recorded.')
      benefits.add(doc)
    }else if(['Claim reversed','Claim rejected','Claim closed'].includes(e.type)){
      // Validated by replay below.
    }else if(e.type==='Agreement'){
      check(Number.isSafeInteger(e.amount)&&e.amount>0&&validText(e.ref))
    }else if(kinds.includes(e.type)){
      check(status==='Action taken'&&validText(e.ref)&&Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=9999999999)
      const id=key(r.sample,clean(r.vendor),ref(e.ref))
      check(!statements.has(id)&&!benefits.has(id),'This supplier document has already been counted. Record each recovery once.')
      benefits.add(id);verified=true
    }else {check(stages.includes(e.type));status=e.type}
   }
   const receipt=delivery(l)
   const claim=creditCase(l.events,r.date)
   check(!receipt||r.intake&&!r.sample,'Delivery checks require a saved purchase.')
   check(!receipt?.pending||!claim&&!l.events.some(e=>kinds.includes(e.type)),'Resolve the delivery before recording a credit or recovery.')
   if(claim)for(const posting of claim.active.values()){
     const line=statements.get(key(r.sample,clean(r.vendor),ref(posting.ref)))
     line.used+=posting.amount
     check(line.used<=line.amount,'Combined allocations exceed the statement line.')
   }
  }
 }
 const byDocument=new Map(records.map(r=>[documentKey(r),r]))
 for(const r of records)if(r.intake)for(const l of r.lines){
   if(!l.a)continue
   check(validText(l.priorRef,80),'Missing previous invoice reference.')
   const prior=byDocument.get(documentKey({...r,ref:l.priorRef}))
   check(prior&&prior.tax===r.tax&&prior.date===l.priorDate&&prior.lines.some(({b})=>
     ['item','sku','size','unit','count','price','ordered','row'].every(k=>b[k]===l.a[k])&&
     (b.grade||'')===(l.a.grade||'')&&clean(b.item)===clean(l.b.item)&&b.sku===l.b.sku&&clean(b.grade||'')===clean(l.b.grade||'')),
     'Previous invoice evidence is missing or differs. Check the original backup.')
 }
 return records
}
export function withEvent(records,id,index,event){
 const next=structuredClone(records),r=next.find(r=>r.id===id),l=r.lines[index]
 if(kinds.includes(event.type)){
   check(l.events.filter(e=>e.type!=='Agreement').at(-1)?.type==='Action taken','Mark action taken before recording a recovery.')
   check(!l.events.some(e=>kinds.includes(e.type)),'Recovery already recorded.')
 }
 l.events.push({...event,at:new Date().toISOString()})
 return validate(next)
}
export function analyse(records){
 const tracks=new Map(),findings=[]
 for(const r of [...records].sort((a,b)=>a.date.localeCompare(b.date)||a.created.localeCompare(b.created))){
  for(const l of r.lines){
   const m=compareMatch(l.a===null?{a:l.b,b:l.b}:l),name=p=>key(group(r),clean(p.grade||""),m.displayUnit,p.sku?'sku':'item',p.sku||clean(p.item))
   if(r.intake){
     m.b={...l.b,invoiceDate:r.date}
     if(l.a)m.a={...l.a,invoiceDate:l.priorDate}
   }
   const prior=tracks.get(name(l.b))||tracks.get(name(l.a??l.b))||[]
   const points=prior.filter(x=>x.r!==r)
   const initial=points[0]?.m.unitA??m.unitA
   const latest=points.at(-1)
   const due=latest?.agreement
   const agreement=l.events.filter(e=>e.type==='Agreement').at(-1)||due
   const over=agreement?m.unitB-agreement.amount/100:0
   const previous=latest?.m.unitB??m.unitA
   const change=(m.unitB/previous-1)*100
   const cumulative=(m.unitB/initial-1)*100
   const consecutive=m.unitB>previous+1e-9?(latest?.consecutive||0)+1:0
   const severity=[]
   if(m.baseQtyB<m.baseQtyA&&same((l.a??l.b).price,l.b.price))severity.push('Smaller pack, same price')
   else if(m.sizeChanged||(l.a??l.b).count!==l.b.count)severity.push('Pack change')
   if(over>1e-9)severity.push('Above agreed rate')
   if(consecutive>=2)severity.push(consecutive+' consecutive rises')
   if(m.direction==='up'&&!severity.length)severity.push('Price rise')
   if(change>1e-7&&!severity.length)severity.push('Above last purchase')
   if(latest&&!same(previous,m.unitA))severity.push('Prior invoice differs from history')
   const status=l.events.filter(e=>e.type!=='Agreement').at(-1)?.type||'Detected'
   const claim=creditCase(l.events,r.date)
   const recovery=claim?.posted?{type:kinds[0],amount:claim.posted,ref:claim.ref}:l.events.find(e=>kinds.includes(e.type))
   const receipt=delivery(l)
   if(receipt?.pending)severity.push('Delivery under review')
   const entry={receipt,track:prior[0]?.track??findings.length,r,l,m,date:r.date,initial,previous,change,cumulative,consecutive,agreement,over,points,
     tags:severity,status,recovery,claim,open:receipt?.pending?true:claim?claim.balance>0:!!severity.length&&!closed.includes(status)&&!recovery,
     weekly:receipt?.pending||l.usage===null?null:(m.unitB-m.unitA)*l.usage}
   prior.push(entry)
   for(const s of [l.b,l.a??l.b])tracks.set(name(s),prior)
   findings.push(entry)
  }
 }
 return findings.reverse()
}
export function stats(f){
 const rates=f.points.map(p=>p.m.unitB)
 const mean=days=>{
   const a=f.points.filter(x=>Date.parse(f.date)-Date.parse(x.date)<=days*86400000)
   return a.length?a.reduce((s,x)=>s+x.m.unitB,0)/a.length:null
 }
 return [mean(30),mean(90),mean(365),rates.length?Math.min(...rates):null]
}
export function reference(records,id){
 const r=records.find(x=>x.id===id&&!x.sample)
 if(!r)return null
 const lines=[],used=new Set()
 for(const f of analyse(records.filter(x=>group(x)===group(r)&&x.date<=r.date))){
   const k=f.track
   if(used.has(k))continue
   used.add(k)
   const p=f.l.b
   const aliases=[...new Set([f,...f.points].flatMap(x=>[clean((x.l.a??x.l.b).item),clean(x.l.b.item)]))]
   lines.push({...p,reference:f.r.ref,aliases,invoiceDate:f.r.date,id:'H'+lines.length,basis:r.tax,kind:'saved pack',raw:
    [f.r.ref,f.r.date,'row '+p.row,p.item,p.count+' × '+p.size+' '+p.unit,'AUD '+p.price].join(' · ')})
 }
 check(lines.length<=300,'More than 300 saved products. Use two invoice files instead.')
 return {record:r,lines}
}

// Corrections never silently reprice a later purchase or change a linked recovery.
export function revise(records,r,l,fields){
 const i=records.indexOf(r), j=r.lines.indexOf(l)
 check(i>=0&&j>=0&&!r.sample,'Reopen the saved purchase.')
 const next=structuredClone(records), bill=next[i], line=bill.lines[j]
 const reason=fields.reason.trim()
 check(validText(reason,160),'Enter a reason for this change.')
 const usage=fields.usage===''?null:Number(fields.usage)
 check(usage===null||(/^\d+(\.\d+)?$/.test(fields.usage)&&usage>0&&usage<=1e9),'Check weekly use.')
 const prior={at:new Date().toISOString(),reason,usage:l.usage,price:l.b.price,ordered:l.b.ordered,total:r.total??null}
 line.usage=usage
 if(r.intake){
  check(/^[1-9]\d{0,5}$/.test(fields.ordered),'Enter whole packs bought.')
  const price=cents(fields.price), ordered=Number(fields.ordered)
  if(price!==Math.round(l.b.price*100)||ordered!==l.b.ordered){
   check(!l.receipts&&!l.events.length&&!records.some(x=>group(x)===group(r)&&x.date>r.date),'This purchase has later history or linked actions. Only weekly use can change.')
   bill.subtotal+=price*ordered-Math.round(l.b.price*100)*l.b.ordered
   bill.total=cents(fields.total)
   Object.assign(line.b,{price:price/100,ordered})
  }else check(cents(fields.total)===r.total,'Check the bill total.')
 }
 check(usage!==l.usage||line.b.price!==l.b.price||line.b.ordered!==l.b.ordered,'No values changed.')
 ;(line.revisions??=[]).push(prior)
 return validate(next)
}

export function reconcile(rows,scope,text,actor){
 check(text.length<=200000,'CSV too large.')
 const [head,...lines]=parseCSV(text)
 check(head?.join(',')==='supplier,venue,gst,statement_line,credit_aud,case_ref,allocate_aud'&&lines.length&&lines.length<=100,'Use the template with 1–100 rows.')
 const cases=analyse(rows).filter(f=>group(f.r)===group(scope)&&f.claim)
 const next=structuredClone(rows),preview=[]
 for(const row of lines){
   const [vendor,venue,tax,doc,total,claim,value]=row.map(x=>x.trim())
   check(row.length===7&&clean(vendor)===clean(scope.vendor)&&clean(venue)===clean(scope.venue)&&tax===scope.tax&&validText(doc)&&validText(claim),'Check supplier, venue, GST and references.')
   const f=cases.find(x=>ref(x.claim.ref)===ref(claim))
   check(f,'Unknown case reference.')
   const line=next.find(r=>r.id===f.r.id).lines[f.r.lines.indexOf(f.l)]
   const amount=cents(value),available=cents(total)
   line.events.push({type:'Claim posted',ref:doc,available,amount,actor,checked:true,at:new Date().toISOString()})
   preview.push(doc+' → '+claim+' · '+f.l.b.item+' · A$'+(amount/100).toFixed(2)+' of A$'+(available/100).toFixed(2))
 }
 return {next:validate(next),preview}
}

// Keep each supplier and GST basis visible. Never net prices against credits.
export function creditHistory(records,venue){
 return analyse(records.filter(r=>!r.sample&&clean(r.venue)===clean(venue)))
   .filter(f=>f.claim||f.recovery)
   .sort((a,b)=>Number(!!b.claim?.balance)-Number(!!a.claim?.balance))
}
export function creditTimeline(events){
 const amounts=new Map()
 return events.filter(e=>e.type.startsWith('Claim ')).map(e=>{
   if(e.type==='Claim posted')amounts.set(ref(e.ref),e.amount)
   const value=e.type==='Claim reversed'?amounts.get(ref(e.ref)):e.amount
   return [e.at.slice(0,10),e.type,e.ref,value?'A$'+(value/100).toFixed(2):'',e.reason,e.actor].filter(Boolean).join(' · ')
 })
}
