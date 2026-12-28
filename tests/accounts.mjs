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

// Only the authenticated grant recipient can read aggregate data.
const owner='00000000-0000-4000-8000-000000000001'
const viewer='00000000-0000-4000-8000-000000000002'
const grants=new Set()
const provider=global.fetch
global.fetch=async(url,opts)=>{
 const u=new URL(url)
 if(u.pathname!=='/rest/v1/mr_viewers')return provider(url,opts)
 const get=k=>u.searchParams.get(k)?.slice(3)
 if(opts.method==='POST'){
   const g=JSON.parse(opts.body)
   grants.add([g.owner_id,g.venue,g.viewer_id].join('/'))
   return new Response(null,{status:204})
 }
 const key=[get('owner_id'),get('venue'),get('viewer_id')].join('/')
 if(opts.method==='DELETE'){grants.delete(key);return new Response(null,{status:204})}
 return Response.json(grants.has(key)?[{mr_backup:{payload:rows}}]:[])
}
assert.equal((await call(viewer,'summary',{owner})).code,403)
assert.equal((await call(owner,'share',{viewer})).code,200)
const summary=await call(viewer,'summary',{owner})
assert.deepEqual(Object.keys(summary.value).sort(),['latest','open','purchases','suppliers'])
assert.equal((await call(viewer,'summary',{owner,venue:'East'})).code,403)
assert.equal((await call('another','summary',{owner})).code,403)
await call(owner,'revoke',{viewer})
assert.equal((await call(viewer,'summary',{owner})).code,403)

import {commercial} from '../server/release.mjs'
const live={...process.env,VERCEL_ENV:'production',MR_COMMERCIAL:'enabled',STRIPE_SECRET_KEY:'sk_live_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture'}
assert.equal(commercial(live),true)
for(const key of ['MR_COMMERCIAL','APP_ORIGIN','SUPABASE_URL','STRIPE_WEBHOOK_SECRET','STRIPE_SECRET_KEY','STRIPE_PRICE_ID','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'])assert.equal(commercial({...live,[key]:''}),false)
assert.equal(commercial({...live,VERCEL_ENV:'preview'}),false)

// Summary-only viewer grants never authorise financial edits or another venue.
assert.equal((await call(owner,'share',{viewer})).code,200)
assert.equal((await call(viewer,'summary',{owner,venue:'West',role:'owner'})).value.purchases,1)
assert.equal((await call(viewer,'read',{owner,owner_id:owner})).value.rows,undefined)
assert.equal((await call(viewer,'summary',{owner:viewer})).code,403)
assert.equal((await call(viewer,'summary',{owner,venue:'East'})).code,403)
await call(viewer,'revoke',{owner_id:owner,viewer:owner})
assert.equal((await call(viewer,'summary',{owner})).code,200)
const signedOut=response()
await account({method:'POST',headers:{origin,host:'test.invalid','content-type':'application/json'},body:{action:'summary',owner,venue:'West'}},signedOut)
assert.equal(signedOut.code,401)
await call(owner,'revoke',{viewer})
assert.equal((await call(viewer,'summary',{owner})).code,403)
console.log('Mock summary boundaries, owner spoofing and revocation passed')
