const key='sb_publishable_7G-IU_uneUF_uGFCjBsQCA_3Sr0iK4X',host='kvdaudtwjkzfppnvvxmz.supabase.co'
const $=id=>document.getElementById(id)
let lastEvent=null,session,me,room,version,socket,beat,poll,epoch=0,requestNo=0,open=false
const say=t=>$('msg').textContent=t
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e}
async function api(path,body,token){
 const r=await fetch('https://'+host+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
 const data=r.status===204?{}:await r.json()
 if(!r.ok){
   if(r.status===401&&token&&token===session?.access_token)end()
   throw Error(data.msg||data.message||data.error_description||'Request failed. Try again.')
 }
 return data
}
const auth=(path,body)=>api('/auth/v1/'+path,body)
const rpc=(op,args={})=>api('/rest/v1/rpc/mr_team_action',{op,args:{room:room?.id,...args}},session.access_token)
function run(fn){return async e=>{
 e?.preventDefault()
 const button=e?.submitter||e?.currentTarget
 if(button?.tagName==='BUTTON')button.disabled=true
 say('')
 try{await fn(e)}catch(error){say(error.message)}
 finally{if(button?.tagName==='BUTTON')button.disabled=false}
}}
function stop(){
 epoch++;requestNo++;clearInterval(beat);clearInterval(poll);socket?.close();socket=null;open=false
 lastEvent=null;$('notice').hidden=true;$('notice').replaceChildren()
 room=null;version=null;$('room').hidden=true;$('sync').textContent=''
 for(const id of ['code','tasks','history','people'])$(id).replaceChildren()
 for(const id of ['invite','add','join','create'])$(id).reset()
 $('members').open=false
}
let expiry
function end(){
 stop();clearTimeout(expiry);session=me=null;$('venues').replaceChildren()
 $('desk').hidden=$('exit').hidden=true;$('auth').hidden=false;$('auth').reset()
 say('Signed out. Sign in to continue.')
}
$('exit').onclick=run(async()=>{const token=session.access_token;end()
 await api('/auth/v1/logout?scope=local',{},token).catch(()=>{if(!session)say('Signed out here. The server could not confirm sign-out.')})})
function start(data){
 session=data;expiry=setTimeout(end,Math.max(0,data.expires_in*1000-5000))
 $('auth').reset();$('auth').hidden=true;$('exit').hidden=$('desk').hidden=false
}
const base64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
let recovery
$('auth').onsubmit=run(async e=>{
 const mode=e.submitter?.value||'login',email=$('email').value.trim(),password=$('password').value
 if(mode!=='recover'&&!password)throw Error('Enter your password.')
 if(recovery){
   await fetch('https://'+host+'/auth/v1/user',{method:'PUT',headers:{apikey:key,Authorization:'Bearer '+recovery,'Content-Type':'application/json'},body:JSON.stringify({password})}).then(r=>{if(!r.ok)throw Error('Cannot update password. Try a stronger password or request another link.')})
   location.replace(location.pathname);return
 }
 if(mode==='login'){
   start(await auth('token?grant_type=password',{email,password}))
   await list();return
 }
 const redirect='?redirect_to='+encodeURIComponent(location.origin+location.pathname)
 if(mode==='recover'){
   const verifier=base64(crypto.getRandomValues(new Uint8Array(48)))
   localStorage.setItem('mr-recover',JSON.stringify([Date.now(),verifier]))
   await auth('recover'+redirect,{email,code_challenge:base64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))),code_challenge_method:'s256'})
 }else await auth('signup'+redirect,{email,password})
 $('password').value='';say('Check your email. Open the link in this browser, then sign in.')
})
const code=new URL(location.href).searchParams.get('code')
if(location.search||location.hash)history.replaceState(null,'',location.pathname)
if(code)run(async()=>{
 const [stamp,verifier]=JSON.parse(localStorage.getItem('mr-recover')||'[]')
 if(!verifier||Date.now()-stamp>3600000)throw Error('Request a fresh reset link in this browser.')
 const data=await auth('token?grant_type=pkce',{auth_code:code,code_verifier:verifier})
 localStorage.removeItem('mr-recover');recovery=data.access_token
 $('email').disabled=$('email').hidden=true;$('password').autocomplete='new-password'
 for(const b of $('auth').querySelectorAll('button'))b.hidden=b.value!=='login'
 $('auth').querySelector('button').textContent='Save new password';say('Choose a new password.')
})()
async function list(chosen){
 stop();const current=epoch
 let data
 try{data=await rpc('list')}catch(err){if(current===epoch)end();throw err}
 if(current!==epoch)return
 me=data.me;$('venues').replaceChildren(...data.rooms.map(r=>new Option(r.title+' · '+r.role,r.id)))
 $('venues').hidden=!data.rooms.length;$('setup').open=!data.rooms.length
 if(!data.rooms.length)return
 room=data.rooms.find(r=>r.id===chosen)||data.rooms[0];$('venues').value=room.id
 await read()
 if(current!==epoch)return
 subscribe(current)
 poll=setInterval(()=>{if(current===epoch){read();if(!socket||socket.readyState===3)subscribe(current)}},12000)
}
$('venues').onchange=run(()=>list($('venues').value))
async function read(){
 const current=epoch,n=++requestNo
 try{
   const data=await rpc('read')
   if(current!==epoch||n!==requestNo)return
   $('sync').textContent=open?'Live updates':'Checks every 12 seconds'
   if(data.revision!==version){
     draw(data)
     const latest=data.events[0]?.seq
     if(version!==null){
       const fresh=data.events.filter(e=>e.seq>lastEvent&&e.actor!==me)
       if(fresh.length){
         const notice=$('notice')
         notice.hidden=false
         const label={assign:'Assignment changed',comment:'New comment',add:'New review',Approved:'Review approved',Rejected:'Review rejected'}
         const title=data.reviews.find(t=>t.id===fresh[0].review)?.title
         const dismiss=el('button','Dismiss')
         dismiss.onclick=()=>{notice.hidden=true}
         notice.replaceChildren((label[fresh[0].action]||'Team updated')+(title?' · '+title:'')+' ',dismiss)
       }
     }
     lastEvent=latest||0
     version=data.revision
   }
 }catch(err){
   if(current!==epoch||n!==requestNo)return
   if(err.message==='Venue unavailable'){stop();$('venues').replaceChildren();$('setup').open=true;say('Access ended. Sign in again to refresh your venues.');return}
   $('sync').textContent='Connection interrupted. Retrying…'
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'&&room&&session)read()
})
function subscribe(current){
 let ws
 try{ws=new WebSocket('wss://'+host+'/realtime/v1/websocket?apikey='+key+'&vsn=1.0.0')}
 catch{return}
 socket=ws
 const topic='realtime:room-'+room.id
 let ref=0,last=Date.now()
 const send=(event,payload,t=topic)=>ws.send(JSON.stringify({topic:t,event,payload,ref:String(++ref)}))
 ws.onopen=()=>{
   if(current!==epoch)return ws.close()
   send('phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'UPDATE',schema:'public',table:'mr_team_signal',filter:'room=eq.'+room.id}]},access_token:session.access_token})
   beat=setInterval(()=>{if(Date.now()-last>55000)ws.close();else if(ws.readyState===1)send('heartbeat',{},'phoenix')},24000)
 }
 ws.onmessage=e=>{
   if(ws!==socket)return
   last=Date.now()
   const {event,payload={}}=JSON.parse(e.data)
   if(event==='system'&&payload.extension==='postgres_changes'){open=payload.status==='ok';read()}
   if(event==='postgres_changes')read()
   if(event==='phx_error'||event==='phx_close'||payload.status==='error')ws.close()
 }
 ws.onclose=()=>{if(ws===socket){clearInterval(beat);open=false;$('sync').textContent='Reconnecting · checking every 12 seconds'}}
}
async function change(op,args){
 const current=epoch
 try{
   const result=await rpc(op,args)
   if(epoch!==current)return
   if(op==='create'||op==='join'){await list(result.room);return}
   if(op==='invite')$('code').textContent='Share privately with the invited person. Valid for 48 hours. '+result.code
   if(op==='cancel'){$('code').textContent='';say('Any pending invitation for that email was cancelled.')}
   await read()
 }catch(err){if(current===epoch){await read();throw err}}
}
for(const id of ['create','join','invite','add']){
 const f=$(id)
 f.onsubmit=run(async e=>{
   const text=f.elements[0].value.trim()
   if(!text)throw Error('Enter a value first.')
   await change(e.submitter?.value||id,{text,role:f.querySelector('select')?.value})
   if(f.elements[0].value.trim()===text)f.reset()
 })
}
function draw({members,reviews,events}){
 const owner=room.role==='Owner',manager=owner||room.role==='Manager'
 const who=id=>{const m=members.find(x=>x.person===id);return m?m.name+' · '+m.role+' · '+id.slice(0,6):'Former member'}
 const button=(title,fn)=>{const b=el('button',title);b.onclick=run(fn);return b}
 $('room').hidden=false;$('invite').hidden=!owner;$('add').hidden=room.role==='Adviser'
 $('people').replaceChildren(...members.map(m=>{
   const p=el('p',who(m.person)+' ')
   if(owner&&m.person!==me)p.append(button('Remove access',()=>{if(confirm('Remove '+who(m.person)+' from this venue?'))return change('revoke',{person:m.person})}))
   return p
 }))
 const title=id=>reviews.find(t=>t.id===id)?.title||''
 $('history').replaceChildren(...events.map(e=>{
   const p=el('p',who(e.actor)+' · '+e.action+' '+(e.action==='add'?'':title(e.review))+' '+(['assign','revoke'].includes(e.action)?who(e.note):e.note))
   p.append(el('br',''),el('small',new Date(e.at).toLocaleString()));return p
 }))
 const tasks=$('tasks')
 if(!reviews.length){tasks.textContent='No reviews yet. Shared decisions and comments will appear here.';return}
 const old=new Map([...tasks.children].map(x=>[x.id,x]))
 if(!old.size)tasks.replaceChildren()
 for(const t of [...reviews].reverse()){
   const args={review:t.id,version:t.version}
   let card=old.get(t.id)
   if(!card){
     card=el('article','');card.id=t.id
     const f=el('form',''),input=el('input','')
     input.required=true;input.maxLength=500;input.placeholder='Comment';input.setAttribute('aria-label','Comment on '+t.title)
     f.append(input,el('button','Post'))
     f.onsubmit=run(async()=>{const text=input.value;await change('comment',{review:t.id,text});if(input.value===text)input.value=''})
     card.append(el('h2',t.title),el('p',''),el('div',''),el('section',''),f)
     tasks.prepend(card)
   }
   const [,meta,actions,notes]=card.children
   meta.textContent=t.stage+' · By '+who(t.author)+' · '+(t.assigned?who(t.assigned):'Unassigned')
   notes.replaceChildren(...events.filter(e=>e.review===t.id&&e.action==='comment').reverse().map(e=>el('p',who(e.actor)+' — '+e.note)))
   if(actions.dataset.version===String(t.version))continue
   actions.dataset.version=t.version;actions.className='row';actions.replaceChildren()
   if(['Approved','Rejected'].includes(t.stage))continue
   if(manager||room.role==='Shift lead'){
     const select=el('select','');select.setAttribute('aria-label','Assign '+t.title)
     select.append(new Option('Choose reviewer',''),...members.filter(m=>m.role!=='Adviser').map(m=>new Option(who(m.person),m.person)))
     actions.append(select,button('Assign',()=>{if(!select.value)throw Error('Choose a reviewer.');return change('assign',{...args,person:select.value})}))
   }
   if(t.assigned===me&&t.stage==='Open')actions.append(button('Start',()=>change('In progress',args)))
   if(manager&&me!==t.author)for(const op of ['Approved','Rejected'])actions.append(button(op==='Approved'?'Approve':'Reject',()=>change(op,args)))
 }
}
