import {available,readConnection} from '../server/connections.mjs'
import {commercial} from '../server/release.mjs'
import {request,db,stripe,plan} from '../server/providers.mjs'
import {validate,clean,analyse} from '../src/monitor.js'
const env=process.env
export default async function account(req,res){
 if(process.env.VERCEL_ENV==="production"&&!commercial())return res.status(404).end()
 res.setHeader('Cache-Control','private, no-store')
 const fail=(code,message)=>res.status(code).json({error:message})
 if(commercial()&&req.headers.origin!==env.APP_ORIGIN)return fail(403,'Invalid domain.')
 if(req.method!=='POST'||!req.headers.host||req.headers.origin!=='https://'+req.headers.host||req.headers['content-type']!=='application/json')return fail(403,'Invalid request.')
 const {action,email,password,venue,rows,updated}=req.body||{}
 if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return fail(503,'Cloud accounts are not configured. Local tools remain available.')
 const auth=(path,token,body)=>request(env.SUPABASE_URL+'/auth/v1/'+path,{method:body?'POST':'GET',headers:{apikey:env.SUPABASE_ANON_KEY,'Content-Type':'application/json',...(token?{Authorization:token}:{})},body:body&&JSON.stringify(body)})
 try{
  if(action==='login'){
   if(typeof email!=='string'||typeof password!=='string'||password.length>512)return fail(400,'Check sign-in details.')
   const result=await auth('token?grant_type=password',null,{email,password})
   return res.json({token:result.access_token})
  }
  const bearer=req.headers.authorization
  if(!bearer?.startsWith('Bearer '))return fail(401,'Sign in again.')
  const user=await auth('user',bearer)
  if(!user.email_confirmed_at||!user.id)return fail(403,'Verified account required.')
  const owner_id=user.id,scope='owner_id=eq.'+encodeURIComponent(owner_id)
  const files='mr_backup?'+scope
  if(action==='connection'){
   if(!available(owner_id).includes(req.body.provider))return fail(403,'Connection unavailable for this account.')
   return res.json(await readConnection(owner_id,req.body.provider,req.body.documentId))
  }
  if(action==='list')return res.json({connections:available(owner_id),account:owner_id,files:await db(files+'&select=venue,updated')})
  if(['share','revoke','members','shared'].includes(action)){
   const {viewer}=req.body
   if(action==='shared'){
    const grants=await db('mr_viewers?viewer_id=eq.'+encodeURIComponent(owner_id)+'&select=owner_id,venue,mr_backup!inner(updated)')
    return res.json({grants})
   }
   if(typeof venue!=='string'||!venue.trim()||venue.length>60)return fail(400,'Choose a saved venue.')
   const grants='mr_viewers?'+scope+'&venue=eq.'+encodeURIComponent(clean(venue))
   if(action==='members')return res.json({members:await db(grants+'&select=viewer_id')})
   if(typeof viewer!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(viewer)||viewer.toLowerCase()===owner_id)return fail(400,'Enter a different verified account ID.')
   if(action==='share')await db('mr_viewers',{owner_id,venue:clean(venue),viewer_id:viewer})
   else await db(grants+'&viewer_id=eq.'+encodeURIComponent(viewer),undefined,'DELETE')
   return res.json({ok:true})
  }
  if(action==='summary'){
   const {owner}=req.body
   if(typeof owner!=='string'||!/^[a-f0-9-]{36}$/i.test(owner)||typeof venue!=='string'||venue.length>60)return fail(400,'Choose a shared venue.')
   const link='mr_viewers?viewer_id=eq.'+encodeURIComponent(owner_id)+'&owner_id=eq.'+encodeURIComponent(owner)+'&venue=eq.'+encodeURIComponent(clean(venue))
   const file=(await db(link+'&select=mr_backup!inner(payload,updated)'))[0]?.mr_backup
   if(!file)return fail(403,'Access unavailable.')
   const data=validate(file.payload)
   if(!data.every(r=>!r.sample&&clean(r.venue)===clean(venue)))return fail(400,'Invalid venue.')
   return res.json({purchases:data.length,suppliers:new Set(data.map(r=>clean(r.vendor))).size,latest:data.map(r=>r.date).sort().at(-1),open:analyse(data).filter(f=>f.open).length})
  }
  if(['read','remove','save'].includes(action)){
   if(typeof venue!=='string'||!venue.trim()||venue.length>60)return fail(400,'Select a venue.')
   const target=files+'&venue=eq.'+encodeURIComponent(clean(venue))
   if(action==='read')return res.json({rows:(await db(target+'&select=payload'))[0]?.payload})
   if(action==='remove'){
    if(!updated)return fail(409,'Refresh before deleting.')
    const key=env.SUPABASE_SERVICE_ROLE_KEY
    const deleted=await request(env.SUPABASE_URL+'/rest/v1/'+target+'&updated=eq.'+encodeURIComponent(updated)+'&select=venue',{method:'DELETE',headers:{apikey:key,Authorization:'Bearer '+key,Prefer:'return=representation'}})
    if(deleted.length!==1)return fail(409,'Backup changed. Refresh first.')
    return res.json({ok:true})
   }
  }
  let customer=(await db('mr_owner?'+scope+'&select=customer'))[0]?.customer
  if(['checkout','portal'].includes(action)&&env.APP_ORIGIN!==req.headers.origin)return fail(403,'Billing is unavailable on this domain.')
  if(action==='checkout'&&commercial()){
   const price=await stripe('prices/'+encodeURIComponent(env.STRIPE_PRICE_ID))
   if(!price.active||price.currency!=='aud'||!price.recurring||!price.livemode)return fail(503,'Subscription unavailable.')
  }
  if(action==='checkout'&&!customer){
   customer=(await stripe('customers',{email:user.email},'owner-'+owner_id)).id
   await db('mr_owner',{owner_id,customer})
   customer=(await db('mr_owner?'+scope+'&select=customer'))[0].customer
  }
  const access=await plan(customer)
  if(action==='plan')return res.json({...access,portal:!!customer})
  if(action==='save'){
   if(!access.paid)return fail(403,'An active trial or subscription is required to save a cloud backup.')
   if(!Array.isArray(rows)||!rows.length||JSON.stringify(rows).length>1500000||!validate(rows).every(r=>!r.sample&&clean(r.venue)===clean(venue)))return fail(400,'Check the venue and backup size.')
   const path=updated?files+'&venue=eq.'+encodeURIComponent(clean(venue))+'&updated=eq.'+encodeURIComponent(updated):'mr_backup'
   const key=env.SUPABASE_SERVICE_ROLE_KEY
   const saved=await request(env.SUPABASE_URL+'/rest/v1/'+path,{method:updated?'PATCH':'POST',headers:{apikey:key,Authorization:'Bearer '+key,Prefer:'return=representation','Content-Type':'application/json'},body:JSON.stringify({owner_id,venue:clean(venue),payload:rows,updated:new Date().toISOString()})})
   if(saved.length!==1)return fail(409,'Backup changed. Refresh and check again.')
   return res.json({ok:true})
  }
  const back=env.APP_ORIGIN+'/#settings'
  if(!customer||env.APP_ORIGIN!==req.headers.origin)return fail(403,'Billing is unavailable on this domain.')
  if(action==='portal')return res.json({url:(await stripe('billing_portal/sessions',{customer,return_url:back})).url})
  if(action==='checkout'&&!access.busy&&env.STRIPE_PRICE_ID){
   const open=await stripe('checkout/sessions?status=open&customer='+encodeURIComponent(customer))
   const active=open.data.find(s=>s.mode==='subscription')
   const session=active||await stripe('checkout/sessions',{customer,mode:'subscription','line_items[0][price]':env.STRIPE_PRICE_ID,'line_items[0][quantity]':'1',success_url:back,cancel_url:back,...(access.trial?{'subscription_data[trial_period_days]':'14'}:{})},'checkout-'+owner_id+'-'+Math.floor(Date.now()/60000))
   return res.json({url:session.url})
  }
  return fail(400,'Check your existing subscription in the portal.')
 }catch{return fail(400,action==='login'?'Sign-in failed. Check your account.':'Request failed. Refresh your account and retry.')}
}
