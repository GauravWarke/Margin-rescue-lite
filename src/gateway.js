// Only synthetic slots can leave this worker. Never proxy user-supplied text.
const MODEL='Qwen/Qwen3-30B-A3B-Instruct-2507';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const sourceFor=slot=>'Espresso beans | '+(slot==='a'?'1 kg':'900 g')+' | pack count 1 | pack price AUD 34.00';
const allowed=['visit','example','review','report','quote','recipe'];
async function reserve(db,day){
 const now=Date.now();
 return db.prepare(`INSERT INTO limits_daily(day,n,last) VALUES(?,1,?)
 ON CONFLICT(day) DO UPDATE SET n=n+1,last=excluded.last
 WHERE n<4 AND excluded.last-last>=5000 RETURNING n`).bind(day,now).first();
}
async function extract(env,slot,day){
 if(!env.NEBIUS_API_KEY)return json({error:'unconfigured'},503);
 const catalog=await fetch('https://tokenfactory.nebius.com/api/public/models_info',{redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!catalog.ok)throw Error();
 const model=(await catalog.json()).filter(x=>x.status==='active').flatMap(x=>x.flavors||[]).find(x=>x.model_id===MODEL);
 const rates=[model?.input_price_per_million_tokens,model?.output_price_per_million_tokens];
 if(!rates.every((v,i)=>typeof v==='number'&&v>=0&&v<=[0.1,0.3][i]))return json({error:'pricing'},503);
 if(!await reserve(env.DB,day))return json({error:'limit'},429);
 const raw=sourceFor(slot);
 const body=JSON.stringify({model:MODEL,temperature:0,max_tokens:480,response_format:{type:'json_object'},messages:[
 {role:'system',content:'Return JSON with a lines array. Extract one invoice row. Fields raw (exact entire source string), item (product only), pack_size (number), unit (as printed), pack_count (integer), pack_price (number). Use null for missing fields. No calculations.'},
 {role:'user',content:raw}]});
 const start=Date.now();
 const result=await fetch('https://api.tokenfactory.nebius.com/v1/chat/completions',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+env.NEBIUS_API_KEY,'Content-Type':'application/json'},body});
 if(!result.ok)throw Error();
 const answer=await result.json(), elapsed_ms=Date.now()-start;
 const choice=answer.choices?.[0];
 if(answer.model!==MODEL||choice?.finish_reason!=='stop')throw Error();
 const lines=JSON.parse(choice.message.content).lines;
 if(!Array.isArray(lines)||lines.length!==1||lines[0]?.raw!==raw)throw Error();
 const {item,pack_size,unit,pack_count,pack_price}=lines[0];
 if(![item,unit].every(s=>s==null||typeof s==='string'&&s.length<100)||![pack_size,pack_count,pack_price].every(n=>n==null||Number.isFinite(n)&&n>0)||pack_count!=null&&!Number.isSafeInteger(pack_count))throw Error();
 const {prompt_tokens=null,completion_tokens=null,total_tokens:tokens=null}=answer.usage||{};
 const nums=[prompt_tokens,completion_tokens,tokens];
 if(!nums.every(n=>n===null||Number.isSafeInteger(n)&&n>=0)||!nums.includes(null)&&tokens!==prompt_tokens+completion_tokens)throw Error();
 return json({lines:[{raw,item,unit,pack_count,pack_price,pack_size}],model:MODEL,elapsed_ms,tokens,prompt_tokens,completion_tokens,received_utc:new Date().toISOString(),usd_per_million:rates});
}
async function api(request,env,url){
 const db=env.DB,path=url.pathname,day=new Date().toISOString().slice(0,10);
 if(request.method==='GET'&&path==='/api/status')return json({live:!!env.NEBIUS_API_KEY&&!!db,model:MODEL});
 if(!db)return json({error:'offline'},503);
 if(request.method==='POST'&&(request.headers.get('Origin')!==url.origin||request.headers.get('X-Review')!=='1'))return json({},403);
 if(path==='/api/extract'&&request.method==='POST'){
   const slot=await request.text();
   if(!['a','b'].includes(slot)||request.headers.get('X-Consent')!=='yes')return json({},400);
   await db.prepare('CREATE TABLE IF NOT EXISTS limits_daily(day TEXT PRIMARY KEY,n INTEGER,last INTEGER)').run();
   return extract(env,slot,day);
 }
 return metrics(request,db,path,day);
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/licences')return new Response(LICENCES,{headers:{'Content-Type':'text/plain; charset=utf-8'}});
 if(url.pathname.startsWith('/ocr/')&&Object.hasOwn(OCR,url.pathname)){
   const data=OCR[url.pathname],type=url.pathname.endsWith('.js')?'application/javascript':url.pathname.endsWith('LICENSE')?'text/plain':'application/octet-stream';
   const bytes=atob(data),body=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)body[i]=bytes.charCodeAt(i);return new Response(body,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=86400'}});
 }
 if(url.pathname.startsWith('/api/')){
   try{return await api(request,env,url)}catch{return json({error:'unavailable'},503)}
 }
 if(request.method==='GET'&&['/','/index.html'].includes(url.pathname))return new Response(PAGE,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
 return new Response('Not found',{status:404});
}};
async function metrics(request,db,path,day){
 if(path!=='/api/review')return json({},404);
 await db.prepare('CREATE TABLE IF NOT EXISTS review_totals(kind TEXT PRIMARY KEY,n INTEGER NOT NULL)').run();
 if(request.method==='POST'){
   const kind=await request.text();
   if(!allowed.includes(kind)&&!/^answer:[012]:[012]:[0123]:[012]$/.test(kind))return json({},400);
   await db.prepare('INSERT INTO review_totals(kind,n) VALUES(?,1) ON CONFLICT(kind) DO UPDATE SET n=n+1').bind(kind).run();
 }else if(request.method!=='GET')return json({},405);
 const {results}=await db.prepare('SELECT kind,n FROM review_totals').all();
 return json({counts:Object.fromEntries(results.map(r=>[r.kind,r.n]))});
}
