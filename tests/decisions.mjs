import assert from 'node:assert/strict'
import {compareActions} from '../src/decisions.js'
const r={current:34/.9,baseline:34,weekly:37.78,unit:'kg',pack:{price:34,unit:'g',size:900,count:1}}
const v={qty:'18',sales:'500',sale:'5',other:'1',waste:'0',fee:'2',verified:true,size:'1000',price:'34',delivery:'0',minimum:'0',shipping:'5',limit:'0'}
const before=JSON.stringify([r,v])
const result=compareActions(r,v)
assert.equal(result.usage,9)
assert.equal(result.lift,7)
assert.equal(result.order.current.packs,10)
assert.equal(result.order.quote.packs,9)
assert.equal(result.order.difference,-2900)
assert.equal(result.loss.toFixed(2),'34.00')
assert.equal(result.offset.toFixed(2),'34.30')
assert.equal(compareActions(r,{...v,limit:'350'}).order.difference,null)
assert.equal(compareActions(r,{...v,waste:'10'}).usage,10)
assert.equal(compareActions(r,{...v,verified:false}).order,undefined)
for(const bad of [{qty:'0'},{sales:'1.2'},{fee:'100'},{waste:'100'},{other:''}])assert.throws(()=>compareActions(r,{...v,...bad}))
assert.equal(before,JSON.stringify([r,v]))
console.log('Four routes, fee rounding, whole packs, minimum spend and invalid inputs passed')
