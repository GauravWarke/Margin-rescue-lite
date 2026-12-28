import {commercial} from './release.mjs'
const env=process.env
export async function request(url,opts){
 const response=await fetch(url,{...opts,signal:AbortSignal.timeout(10000),redirect:'error'})
 if(!response.ok)throw Error('Provider request failed')
 return response.status===204?null:response.json()
}
export function db(path,body,method=body?'POST':'GET'){
 const key=env.SUPABASE_SERVICE_ROLE_KEY
 return request(env.SUPABASE_URL+'/rest/v1/'+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:body&&JSON.stringify(body)})
}
export function stripe(path,params,id){
 if(!env.STRIPE_SECRET_KEY?.startsWith(commercial()?'sk_live_':'sk_test_'))throw Error('Wrong billing environment')
 return request('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded',...(id?{'Idempotency-Key':id}:{})},body:params?new URLSearchParams(params):undefined})
}
export async function plan(customer){
 if(!customer)return {paid:false,status:'Free'}
 const {data,has_more}=await stripe('subscriptions?status=all&limit=100&customer='+encodeURIComponent(customer))
 if(has_more)throw Error('Check subscription history')
 const existing=data.filter(s=>s.status!=='canceled'&&s.status!=='incomplete_expired')
 const paid=existing.find(s=>['active','trialing'].includes(s.status)&&s.items.data.some(i=>i.price.id===env.STRIPE_PRICE_ID))
 return {paid:!!paid,status:paid?.status||existing[0]?.status||'Free',trial:!data.length,busy:!!existing.length}
}
