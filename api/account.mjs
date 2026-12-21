import {request,db,stripe,plan} from '../server/providers.mjs'
import {validate,clean} from '../src/monitor.js'
const env=process.env
export default async function account(req,res){
 if(process.env.VERCEL_ENV==="production")return res.status(404).end()
 res.setHeader('Cache-Control','private, no-store')
 const fail=(code,message)=>res.status(code).json({error:message})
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
  if(action==='list')return res.json({files:await db(files+'&select=venue,updated')})
  if(['read','remove','save'].includes(action)){
   if(typeof venue!=='string'||!venue.trim()||venue.length>60)return fail(400,'Select a venue.')
   const target=files+'&venue=eq.'+encodeURIComponent(clean(venue))
   if(action==='read')return res.json({rows:(await db(target+'&select=payload'))[0]?.payload})
   if(action==='remove'){
    await db(target,undefined,'DELETE')
    return res.json({ok:true})
   }
  }
  let customer=(await db('mr_owner?'+scope+'&select=customer'))[0]?.customer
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
