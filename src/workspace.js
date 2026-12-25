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
