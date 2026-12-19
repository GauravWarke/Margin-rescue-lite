// Fictional records only. AUD cents unless stated. One representative product per supplier.
import {mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

// business, venue, supplier, product, previous size/unit, pack count,
// previous and current pack cents, current size/unit, weekly usage, recipe g/mL/each
const profiles = [
  ['cafe','Clay','Roaster','Espresso beans',1,'kg',1,3400,3400,900,'g',10,18],
  ['bakery','Hill','Mill','Plain flour',25,'kg',1,3250,3750,25,'kg',50,150],
  ['restaurant','River','Dairy','Cream',2,'L',6,3600,4200,2,'L',24,100],
  ['restaurant','River','Mill','Plain flour',10,'kg',1,1600,1400,10,'kg',20,150],
  ['grocery','Park','Produce','Apples',5,'kg',1,2000,1800,5,'kg',100,1000],
  ['group','North','Dairy','Whole milk',2,'L',6,1980,2100,2,'L',120,200],
  ['group','South','Dairy','Whole milk',2,'L',6,1980,1980,2,'L',120,200]
]

export function businesses(){
  return profiles.map(([business,venue,vendor,item,size,unit,count,oldPrice,newPrice,
    newSize,newUnit,usage,recipeAmount],i)=>{
    const tax = ['ex','free','inc','free','free','ex','ex'][i]
    const bills = Array.from({length:12},(_,m)=>{
      const date = '2025-'+String(m+1).padStart(2,'0')+'-15'
      const [s,u,cents] = m<6?[size,unit,oldPrice]:[newSize,newUnit,newPrice]
      const packs = [40,8,8,8,80,40,40][i]+m
      const csv = 'item,pack_size,unit,pack_count,line_total,packs_ordered,gst_basis,invoice_date\n'+
        [item,s,u,count,(cents*packs/100).toFixed(2),packs,tax,date].join(',')
      return {date,ref:'INV-'+(101+m),csv,packs,total:cents*packs}
    })
    return {business,venue,vendor,item,tax,usage,recipeAmount,bills}
  })
}

// Operating inputs are test controls for future phases, separate from the bill subset.
export function operations(series){
  const venues = [...new Set(series.map(s=>s.venue))]
  return venues.flatMap((venue,i)=>Array.from({length:12},(_,m)=>{
    const wages=800000+i*50000
    return {venue,month:'2025-'+String(m+1).padStart(2,'0'),sales:3000000+i*200000+m*10000,
      wages,superExpense:wages*12/100,otherExpenses:450000,goodsConsumed:1000000,
      inventory:{unit:'each',opening:100,received:50,used:110,wasted:2,closing:38}}
  }))
}

export const creditCase = {
  venue:'Hill',vendor:'Mill',ref:'INV-107',agreedPack:3250,disputedPacks:14,
  promised:7000,credits:[{ref:'CN-1',amount:2000},{ref:'CN-2',amount:1500}],
  refund:{ref:'RF-1',amount:500},remaining:3000
}

// Explicit export only. Never include the financial fixtures in the public build.
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const series=businesses()
  const target=process.argv[2]
  if(!target)throw Error('Provide a new output directory outside public/')
  mkdirSync(target)
  for(const s of series)for(const bill of s.bills){
    writeFileSync(join(target,[s.venue,s.vendor,bill.ref].join('-')+'.csv'),bill.csv)
  }
  writeFileSync(join(target,'controls.json'),JSON.stringify({synthetic:true,series,
    operations:operations(series),creditCase},null,2))
}
