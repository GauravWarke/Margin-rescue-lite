import assert from 'node:assert/strict'
import worker from './rescue.mjs'
let calls=0
const env={AI:{run:async(_,data)=>{calls++;assert.match(data.messages[1].content,/And then/);return {response:'Open the Review tab.'}}},CHAT_LIMIT:{limit:async()=>({success:true})}}
const request=(body,settings={},headers={})=>worker.fetch(new Request('https://demo.test/api/guide',{method:'POST',headers:{Origin:'https://demo.test','X-Rescue':'consent','Content-Type':'application/json','Content-Length':String(JSON.stringify(body).length),...headers},body:JSON.stringify(body)}),{...env,...settings})
const body={page:'insights',questions:['Where are invoice results?','And then?']}
assert.equal((await (await request(body)).json()).answer,'Open the Review tab.')
for(const other of [{invoice:'sample'},{questions:['$34.00']},{questions:[]},{questions:['a@b']},{questions:['x'.repeat(201)]},{page:'<html>'}])assert.equal((await request({...body,...other})).status,400)
assert.equal((await request(body,{}, {'X-Rescue':''})).status,403)
assert.equal((await request(body,{}, {Origin:'https://different.test'})).status,403)
assert.equal((await request(body,{CHAT_LIMIT:{limit:async()=>({success:false})}})).status,429)
assert.equal((await request(body,{AI:null})).status,503)
assert.equal((await request(body,{AI:{run:async()=>{throw Error()}}})).status,503)
assert.equal((await request(body,{AI:{run:async()=>({response:'$999'})}})).status,502)
assert.equal(calls,1)
assert.equal((await request({...body,page:'settings'})).status,200)
assert.equal((await request({...body,page:'unknown'})).status,400)
console.log('16 AI gateway checks passed with a simulated model')

import feedback from './api/feedback.mjs'
const choices={area:'invoices',rating:'yes',reason:'none'}
const submit=(body,origin='https://demo.test')=>feedback({
  method:'POST',headers:{host:'demo.test',origin,'content-type':'application/json'},body
},{setHeader(){},status(code){return {end:()=>code}}})
assert.equal(submit(choices),204)
assert.equal(submit({...choices,invoice:'private'}),400)
assert.equal(submit({...choices,rating:'unknown'}),400)
assert.equal(submit(choices,'https://other.test'),403)
console.log('Feedback submission checks passed')
