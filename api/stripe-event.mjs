import {commercial} from '../server/release.mjs'
import {createHmac,timingSafeEqual} from 'node:crypto'
import {db} from '../server/providers.mjs'
export const config={api:{bodyParser:false}}
export function verify(raw,header,secret){
 const parts=header.split(','),t=parts.find(x=>x.startsWith('t='))?.slice(2)
 if(!secret||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)throw Error('Expired')
 const expected=createHmac('sha256',secret).update(t+'.').update(raw).digest()
 if(!parts.some(x=>/^v1=[a-f0-9]{64}$/.test(x)&&timingSafeEqual(expected,Buffer.from(x.slice(3),'hex'))))throw Error('Invalid')
 const event=JSON.parse(raw)
 if(event.livemode!==commercial()||!/^evt_\w+$/.test(event.id)||typeof event.type!=='string')throw Error('Invalid')
 return event
}
export default async function receive(req,res){
 if(process.env.VERCEL_ENV==="production"&&!commercial())return res.status(404).end()
 if(req.method!=='POST')return res.status(405).end()
 let event
 try{
  let size=0
  const chunks=[]
  for await(const chunk of req){
   size+=chunk.length
   if(size>500000)return res.status(413).end()
   chunks.push(Buffer.from(chunk))
  }
  event=verify(Buffer.concat(chunks),req.headers['stripe-signature'],process.env.STRIPE_WEBHOOK_SECRET)
 }catch{return res.status(400).end()}
 try{
  await db('mr_events',{event_id:event.id,kind:event.type})
  res.status(204).end()
 }catch{res.status(503).end()}
}
