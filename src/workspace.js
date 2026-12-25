import {clean} from './monitor.js'

// Index is part of v3 shift backups. Append only.
export const profiles=[
 {name:'Café',tip:'Start with beans in grams and the dose for one coffee.'},
 {name:'Bakery',tip:'Enter flour used per batch and the number of saleable rolls.'},
 {name:'Grocery brand',tip:'Include the pouch and label in the cost of each retail pack.'}
]
export function directory(records,venue){
 const venues=new Map(),suppliers=new Map()
 for(const r of records){
   if(r.sample!==false||!r.venue?.trim()||!r.vendor?.trim())continue
   const key=clean(r.venue)
   venues.set(key,r.venue.trim())
   if(key===clean(venue))suppliers.set(clean(r.vendor),r.vendor.trim())
 }
 return {venues:[...venues.values()].sort(),suppliers:[...suppliers.values()].sort()}
}

import {validate,documentKey} from './monitor.js'

export function reviewHistory(current,incoming){
 validate(current)
 validate(incoming)
 const byId=new Map(current.map(r=>[r.id,r]))
 const byDocument=new Map(current.map(r=>[documentKey(r),r]))
 const additions=[],duplicates=[],conflicts=[]
 for(const row of incoming){
   const prior=byId.get(row.id)||byDocument.get(documentKey(row))
   if(!prior)additions.push(row)
   else if(JSON.stringify(prior)===JSON.stringify(row))duplicates.push(row)
   else conflicts.push(row)
 }
 // Never split a linked credit or reversal across a partial import.
 let merged=null,warning=''
 if(conflicts.length)warning='Matching references or IDs have different records. Check both copies before replacing anything.'
 else if(additions.length){
   try{
     const next=validate([...current,...additions])
     if(JSON.stringify({version:1,records:next}).length>4000000)throw Error()
     merged=next
   }catch{warning='These histories cannot be combined. Check credit references and history limits.'}
 }
 return {merged,additions,duplicates,conflicts,warning}
}
