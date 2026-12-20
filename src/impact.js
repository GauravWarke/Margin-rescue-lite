// Compare the same volume at both rates. Round once per line, never per pack.
function decimal(n){
 const [digits,exp='0']=String(n).split('e')
 const places=(digits.split('.')[1]||'').length-Number(exp)
 return [BigInt(digits.replace('.',''))*10n**BigInt(Math.max(0,-places)),10n**BigInt(Math.max(0,places))]
}
export function difference(m){
 const [a,d]=decimal(m.a.price),[b,e]=decimal(m.b.price)
 const [old,od]=decimal(m.baseQtyA),[now,nd]=decimal(m.baseQtyB)
 const num=(b*d*old*nd-a*e*now*od)*BigInt(m.b.ordered)*100n
 const den=e*d*old*nd
 const cents=Number((num+(num<0?-1n:1n)*den/2n)/den)
 return Number.isSafeInteger(cents)?cents:null
}
export function impact(data){
 const totals=new Map(),seen=new Set()
 let rises=0,falls=0,weekly=0,covered=0,forecasts=0
 const lines=data.map(x=>{
  const {m}=x
  let reason=x.reason
  if(!reason&&x.date&&x.prior&&x.date<=x.prior)reason='Check invoice dates'
  if(!reason&&!m.reliable)reason='Review match'
  const valid=!reason
  let estimate=null
  if(valid&&!seen.has(x.track)){
   seen.add(x.track)
   if(x.usage>0){
    estimate=(m.unitB-m.unitA)*x.usage
    weekly+=Math.max(0,estimate)
    forecasts++
   }
  }
  if(!reason&&!m.b.ordered)reason='Enter packs bought'
  const cents=reason?null:difference(m)
  if(cents===null&&!reason)reason='Check amount'
  if(cents!==null){
   rises+=Math.max(0,cents)
   falls+=Math.max(0,-cents)
   covered++
   if(cents>0&&x.vendor)totals.set(x.vendor,(totals.get(x.vendor)||0)+cents)
  }
  return {...x,reason,valid,cents,estimate}
 }).sort((a,b)=>(b.cents??-Infinity)-(a.cents??-Infinity))
 if(!Number.isSafeInteger(rises)||!Number.isSafeInteger(falls))throw Error('Choose a smaller reporting period.')
 return {lines,rises,falls,weekly,covered,forecasts,top:[...totals].sort((a,b)=>b[1]-a[1])[0]}
}
export function recipe(m,quantity,other,price,cups,target){
 const scale=m.dimension==='count'?1:1000
 const cost=m.unitB*quantity/scale,old=m.unitA*quantity/scale
 const change=cost-old, total=cost+other
 return {cost,old,change,total,weekly:change*cups,margin:100*(1-total/price),prior:100*(1-(old+other)/price),target:Math.ceil(total*100/(1-target/100)-1e-9)/100}
}
export function evidenceCSV(rows){
 const cell=x=>'"'+String(x??'').replace(/^[\s\u0000-\u001f]*[=+@-]/u,s=>typeof x==='number'?s:"'"+s).replaceAll('"','""')+'"'
 return rows.map(row=>row.map(cell).join(',')).join('\r\n')
}
