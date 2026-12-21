import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {createHmac} from 'node:crypto'
import account from '../api/account.mjs'
import webhook from '../api/stripe-event.mjs'
import {snapshot} from '../src/monitor.js'
import {compareInvoices} from '../src/core.js'
const origin='https://test.invalid'
Object.assign(process.env,{SUPABASE_URL:origin,SUPABASE_ANON_KEY:'fake',SUPABASE_SERVICE_ROLE_KEY:'fake',STRIPE_SECRET_KEY:'sk_test_fake',STRIPE_PRICE_ID:'price_test',STRIPE_WEBHOOK_SECRET:'fixture',APP_ORIGIN:origin})
const records=new Map(),events=new Set()
let status='trialing'
global.fetch=async (url,options)=>{
 const u=new URL(url),path=u.pathname
 const json=x=>Response.json(x)
 const owner=u.searchParams.get('owner_id')?.slice(3)
 if(path==='/auth/v1/user')return json({id:options.headers.Authorization.split(' ')[1],email_confirmed_at:'yes'})
 if(path==='/rest/v1/mr_owner')return json([{customer:'cus_'+owner}])
 if(path==='/v1/subscriptions')return json({data:[{status,items:{data:[{price:{id:'price_test'}}]}}]})
 if(path==='/rest/v1/mr_events'){
  events.add(JSON.parse(options.body).event_id)
  return new Response(null,{status:204})
 }
 if(path==='/rest/v1/mr_backup'){
  if(options.method==='POST'){
   const data=JSON.parse(options.body)
   records.set(data.owner_id,data)
   return json([data])
  }
  if(options.method==='DELETE'){records.delete(owner);return new Response(null,{status:204})}
  return json(records.has(owner)?[records.get(owner)]:[])
 }
 throw Error(path)
}
const response=()=>({code:200,setHeader(){},status(code){this.code=code;return this},json(value){this.value=value},end(){}})
async function call(user,action,body={}){
 const res=response()
 await account({method:'POST',headers:{origin,host:'test.invalid',authorization:'Bearer '+user,'content-type':'application/json'},body:{action,owner_id:'alice',venue:'West',...body}},res)
 return res
}
const bill=price=>'item,pack_size,unit,pack_count,pack_price\nMilk,1,L,1,'+price
const rows=[snapshot({venue:'West',vendor:'Local',date:'2026-10-02',ref:'INV-1',sample:false,tax:'ex'},compareInvoices(bill(2),bill(3),['ex','ex']).rows,{})]
assert.equal((await call('alice','save',{rows})).value.ok,true)
assert.equal((await call('bob','read')).value.rows,undefined)
assert.equal((await call('bob','list')).value.files.length,0)
await call('bob','remove')
assert.equal((await call('alice','read')).value.rows.length,1)
assert.equal((await call('alice','save',{rows,venue:'East'})).code,400)
status='canceled'
assert.equal((await call('alice','save',{rows})).code,403)
assert.equal((await call('alice','read')).value.rows.length,1)
const raw='{"livemode":false,"id":"evt_sample","type":"customer.subscription.deleted"}'
const ts=Math.floor(Date.now()/1000)
const sig=createHmac('sha256','fixture').update(ts+'.'+raw).digest('hex')
for(const body of [raw,raw,raw+' ']){
 const req=Readable.from([Buffer.from(body)])
 req.method='POST';req.headers={'stripe-signature':'t='+ts+',v1='+sig}
 const res=response()
 await webhook(req,res)
 assert.equal(res.code,body===raw?204:400)
}
assert.equal(events.size,1)
console.log('Mock owner isolation, plan, cancellation and signed replay tests passed')
