import {renderHandover} from './workspace.js'
import {renderBrief} from './report.js'
import {studio,renderForecast} from './studio.js'
import {creditHistory,creditTimeline,analyse,clean} from './monitor.js'
const cash=n=>'A$'+n.toFixed(2)
const pct=n=>(n>0?'+':'')+n.toFixed(1)+'%'
const escape=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const sample=[
 ['Carlton','Espresso beans','North Roast',34,34/0.9,10,'kg'],
 ['Carlton','Almond meal','Mill House',14.5,16.8,4,'kg'],
 ['Richmond','Butter','Dairy Lane',9,10,14,'kg'],
 ['Richmond','Full cream milk','Dairy Lane',2,2.12,80,'L'],
 ['Brunswick','Bread flour','Mill House',1.3,1.3,15,'kg']
].map(([venue,item,vendor,old,price,use,unit],i)=>({tax:"demo",venue,item,vendor,old,price,unit,use,date:'2026-12-18',pack:i===0?{size:900,unit:'g',price:34,count:1}:null,id:'demo'+i,ref:'DEMO-'+(i+1)}))

import {buildProSummary} from './pro-summary.js'
const basisName=k=>({ex:'Excluding GST',inc:'Including GST',free:'GST-free',demo:'Example'}[k]||'GST unresolved')
export function separateWeekly(rows){
 const totals=new Map()
 for(const row of rows){
   const n=estimate(row)
   if(n>0&&['ex','inc','free','demo'].includes(row.tax))totals.set(row.tax,(totals.get(row.tax)||0)+n)
 }
 return [...totals].map(([k,v])=>basisName(k)+' '+cash(v)+'/week').join(' · ')
}
export function latestRows(records){
 const scoped=new Map()
 const seen=new Set(),rows=[]
 for(const f of analyse(records.filter(r=>!r.sample))){
   if(seen.has(f.track))continue
   seen.add(f.track)
   const {r,l,m}=f
   const key=clean(r.venue)
   if(!scoped.has(key))scoped.set(key,buildProSummary(records,{venue:r.venue,weeks:1}).sections)
   const match=scoped.get(key)[r.tax]?.items.find(x=>x.id===r.id&&x.row===l.b.row)
   rows.push({tax:r.tax,hold:!!f.receipt?.pending,verified:f.receipt?.pending?null:match?.weekly??null,venue:r.venue,vendor:r.vendor,item:l.b.item,unit:m.displayUnit,date:r.date,ref:r.ref,
     balance:f.claim?.balance||0,posted:f.claim?.posted||0,old:l.a===null?null:m.unitA,price:m.unitB,use:l.usage,id:JSON.stringify([r.id,r.lines.indexOf(l),r.date,m.unitB])})
 }
 return rows
}
export function estimate(row){
 if(Object.hasOwn(row,"verified"))return row.verified
 return row.old===null||row.use==null?null:(row.price-row.old)*row.use
}
function play(node,frames,duration=235,delay=0){
 if(!node||document.documentElement.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 node.getAnimations().filter(a=>a.id==='suiteEntry').forEach(a=>a.cancel())
 node.animate(frames,{id:'suiteEntry',duration,delay,fill:'backwards',easing:'cubic-bezier(.19,.76,.26,1)'})
}

// Only mount on demand. Keep the existing forecast and evidence as the source of truth.
function visualReview(work,page,example,title,rows){
 const host=document.createElement('details')
 host.className='mrModel workspaceFigure'
 const summary=document.createElement('summary')
 summary.textContent=title+' · 3D'
 host.append(summary)
 const heading=work.querySelector('header')
 if(heading)heading.after(host)
 else work.prepend(host)
 host.ontoggle=async()=>{
   if(!host.open||host.dataset.started)return
   host.dataset.started='1'
   const description=document.createElement('p')
   description.textContent=(example?'Example · ':'')+rows.map(([label,,text])=>label+' — '+text).join('  ·  ')
   host.append(description)
   try{
     const {mount}=await import('./models.js')
     if(!host.isConnected)return
     mount(host,page,()=>!document.documentElement.classList.contains('still')&&!matchMedia('(prefers-reduced-motion: reduce)').matches,
       {title,rows,accent:{teams:'ff8748',partners:'883458',pro:'c87835'}[page]})
   }catch{description.append(' Illustration unavailable.')}
 }
}

export function suite(){
 const dashboard=studio()
 const rooms=new Map(),extraVenues=new Map()
 function requestReview(item,origin,target=venue,sampleMode=example){
   const key=clean(target||'')
   if(!sampleMode)extraVenues.set(key,target||'My workspace')
   const room=(sampleMode?'demo:':'local:')+key
   const title=(origin+' · '+item).slice(0,180)
   if(!manualTasks.some(r=>r.scope===room&&r.item===title&&tasks.get(r.id)?.stage!==2))
     manualTasks.push({item:title,scope:room,id:crypto.randomUUID()})
   example=sampleMode;venue=key;filter='all';laneFocus=-1;preview=false
   filters.delete('teams:'+room)
   location.hash='teams'
 }
 const shiftLog=new Map(),followUps=new Map()
 const lastVenue=new Map()
 let example=false,venue='',chosen='',query='',weeks=1,filter='all',preview=false
 const filters=new Map()
 function finder(anchor,label,key,refresh){
   const row=document.createElement('label')
   row.className='findRows'
   row.innerHTML=label+'<input type="search"><span role="status"></span>'
   anchor.before(row)
   const field=row.querySelector('input')
   field.value=filters.get(key)||''
   field.oninput=()=>{filters.set(key,field.value);refresh()}
   return {matches:text=>clean(text).includes(clean(field.value)),
     count:n=>{row.querySelector('span').textContent=field.value.trim()?(n?n+' matching':'No matches. Clear the search to see all.') : ''}}
 }
 const deadlines=new Map(),manualTasks=[],models=new Map()
 let legacyTax='ex',reviewHere=false
 let laneFocus=-1,largePrint=false
 let draftTitle=''
 const reviewed=new Map(),tasks=new Map(),notes=new Map(),volumes=new Map()
 function show(root,records){
   root.querySelector('.workspaceFigure')?.dispose?.()
   const entering=!root.firstElementChild
   const page=root.id,live=latestRows(records)
   const rows=example?sample:live
   const venues=[...new Map(rows.map(r=>[clean(r.venue),r.venue])).entries()]
   if(!example&&page==='teams'){
     for(const pair of extraVenues)if(!venues.some(([key])=>key===pair[0]))venues.push(pair)
     if(manualTasks.some(t=>t.scope==='local:')&&!venues.some(([k])=>!k))venues.push(['','My workspace'])
   }
   if(!venues.length)venues.push(['','My workspace'])
   if(!venues.some(([key])=>key===venue))venue=venues[0]?.[0]||''
   const local=rows.filter(r=>clean(r.venue)===venue)
   const rises=local.filter(r=>r.old!==null&&r.price>r.old).sort((a,b)=>(estimate(b)??-1)-(estimate(a)??-1))
   const known=rises.filter(r=>estimate(r)!==null)
   const weeklyText=separateWeekly(known)
   const total=new Set(known.map(r=>r.tax)).size===1?known.reduce((n,r)=>n+estimate(r),0):null
   const scope=(example?'demo:':'local:')+venue
   const task=r=>tasks.get(r.id)||{owner:'',stage:0}
   const names=['To review','In progress','Reviewed']
   const get=s=>root.querySelector(s)
   document.dispatchEvent(new Event('rescue-context'))
   const again=()=>show(root,records)
   const selector='<label>Venue <select class="venue">'+venues.map(([key,name])=>'<option value="'+escape(key)+'" '+(key===venue?'selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label>'
   const brand={pro:'Pro',teams:'Teams',partners:'Partners'}[page]
   root.innerHTML=`<div class="identity"><a href="#home">Margin Rescue</a><b>${brand}</b><button class="allProducts" aria-haspopup="dialog">Products</button></div><nav aria-label="Product workspace"><a href="#shelf">Lite</a>${['pro','teams','partners'].map(key=>'<a href="#'+key+'" '+(key===page?'aria-current="page"':'')+'>'+key+'</a>').join('')}<a href="#settings">Settings</a><button class="help">Ask Rescue</button></nav>
   <div class="source">
     <strong>${example?'Example · Fictional venues':'My records'}</strong>
     <button class="toggle">${example?'Use my records':'Load example'}</button>
     <!--team-preview-->
     <details class="workOptions"><summary>Options</summary>
       <div><a href="#purchase">Add purchase ↗</a><a href="${page}.html" target="_blank" rel="noopener">Tour ↗</a>
       <span class="workPrivacy">Preview · Unsaved workspace edits clear on reload. <a href="#settings">Purchase storage and backups</a></span></div>
     </details>
   </div>
   <div class="work"></div>
   <p class="fine">Preview · AUD · Latest saved line per supplier, product and GST basis. ${page==='pro'?'Net change includes decreases and excludes unresolved items.':'Weekly increases exclude decreases and missing quantities.'} Assignments and notes stay in this tab until reload.</p>`
   const options=get('.workOptions')
   options.onkeydown=e=>{if(e.key==='Escape'){options.open=false;options.querySelector('summary').focus()}}
   options.onfocusout=e=>{if(e.relatedTarget&&!options.contains(e.relatedTarget))options.open=false}
   options.onclick=e=>{if(e.target.closest('a'))options.open=false}
   get('.allProducts').onclick=()=>document.getElementById('suiteMenu').showModal()
   get('.help').onclick=()=>document.getElementById('askGuide').click()
   get('.toggle').onclick=()=>{
     lastVenue.set(example,venue);example=!example;venue=lastVenue.get(example)||'';query='';preview=false;filter='all';again()
     get('.toggle').focus({preventScroll:true})
     play(get('.work'),[{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'none'}])
   }
   const work=get('.work')
   if(page==='teams'||page==='partners')work.rescueHelp=()=>({
     explanation:(example?'Example · ':'Local · ')+(known.length?
       weeklyText+' across '+known.length+' of '+local.filter(r=>r.old!==null&&r.price>r.old).length+' rises. Latest invoice per product and supplier, using fixed weekly quantities. Excludes missing usage, decreases and credits.':
       'No weekly estimate available. Check the invoice match and weekly quantity first.')+
       (page==='teams'?' Reviewing a task never posts money.':' Review the selected brief before export.'),
     actions:[[page==='teams'?'Review handover':'Review brief',()=>work.querySelector(page==='teams'?'.filter':'.proof')?.focus()]]
   })
   if(page==='teams')get('nav').insertAdjacentHTML('afterbegin','<small>WORKSPACES</small>')
   if(page==='partners')get('nav').setAttribute('aria-label','Advisory navigation')
   if(page==='pro'&&(reviewHere||(new URLSearchParams(location.search).get('studio')??document.body.dataset.studio)==='1')){
     dashboard(work,records,venue,example,local,selector,again,visualReview)
   }else if(page==='pro'){
     renderForecast({records,venue,example,local,scope,models,get,work,rows,selector,escape,pct,estimate,cash,visualReview,page,again,root,finder,volumes,state:{
       get legacyTax(){return legacyTax},set legacyTax(value){legacyTax=value},
       get reviewHere(){return reviewHere},set reviewHere(value){reviewHere=value},
       get weeks(){return weeks},set weeks(value){weeks=value},
       get chosen(){return chosen},set chosen(value){chosen=value}
     }})
   }else if(page==='teams'){
     renderHandover({rooms,extraVenues,shiftLog,example,analyse,records,rows,rises,manualTasks,scope,work,selector,venues,escape,task,names,pct,basisName,cash,estimate,get,root,filters,again,visualReview,page,play,finder,deadlines,tasks,state:{
       get laneFocus(){return laneFocus},set laneFocus(value){laneFocus=value},
       get filter(){return filter},set filter(value){filter=value},
       get venue(){return venue},set venue(value){venue=value}
     }})
   }else{
     renderBrief({followUps,venues,rises,basisName,estimate,cash,names,task,deadlines,work,escape,example,known,weeklyText,visualReview,page,get,scope,local,notes,reviewed,total,again,play,root,state:{
       get draftTitle(){return draftTitle},set draftTitle(value){draftTitle=value},
       get preview(){return preview},set preview(value){preview=value},
       get largePrint(){return largePrint},set largePrint(value){largePrint=value},
       get venue(){return venue},set venue(value){venue=value},
       get query(){return query},set query(value){query=value}
     }})
   }
   if(page==='partners'||page==='pro'){
     work.addEventListener('requestReview',event=>requestReview(event.detail,'Pro'))
     if(page==='partners'&&venue){
       const ask=document.createElement('button')
       ask.textContent='Request team sign-off'
       ask.onclick=()=>requestReview('Review the weekly brief for '+venues.find(v=>v[0]===venue)[1],'Partners')
       get('.reviewLog').append(ask)
     }
   }
   if(entering){
     const target={pro:'.terminal article',teams:'.lanes>section',partners:'.casebook article'}[page]
     root.querySelectorAll(target).forEach((node,i)=>play(node,[{opacity:.3,transform:page==='pro'?'translateY(10px)':page==='partners'?'perspective(1000px) rotateY(-8deg)':'translateY(18px)'},{opacity:1,transform:'none'}],page==='teams'?210:300,30*i))
   }
   // Reuse the existing selector in the product context bar.
   if(page==='pro'&&!example&&venue){
     const cases=creditHistory(records,venue)
     if(cases.length){
       const money=c=>cash(c/100)
       const list=cases.map(({r,l,claim:c,recovery},index)=>{
         const label=c?c.rejected?'Closed without further credit':c.balance?money(c.balance)+' outstanding':'Paid in full':
           recovery.type==='Credit received'?'Unverified credit':'Price correction'
         const facts=c?['Case '+c.ref+' · Due '+c.due,'Approved '+money(c.amount)+' · Posted '+money(c.posted)+' · Outstanding '+money(c.balance),...creditTimeline(l.events)]:
           [recovery.ref+' · '+money(recovery.amount)+' · Excluded from posted credits']
         return `<details><summary>${escape(l.b.item)} · ${escape(r.vendor)} · ${label}</summary>
           <p>${escape(r.date)} · Invoice ${escape(r.ref)} · ${escape(r.tax)} GST</p>
           ${facts.map(line=>'<p>'+escape(line)+'</p>').join('')}<a href="#ledger" data-credit-index="${index}">${c?'Manage credit':'Review entry'} in Cost monitor →</a></details>`
       }).join('')
       work.insertAdjacentHTML('beforeend',`<section class="proCredits"><h3>Supplier credits</h3>
         <p>${cases.filter(f=>f.claim?.balance).length} open · Separate from the cost forecast</p>
         ${list}</section>`)
       work.querySelectorAll('[data-credit-index]').forEach(link=>link.onclick=e=>{
         if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
         const finding=cases[link.dataset.creditIndex]
         root.dispatchEvent(new CustomEvent('credit-review',{detail:{id:finding.r.id,claim:!!finding.claim}}))
       })
     }
   }
   if(!get('.venue')&&venue)get('.source').insertAdjacentHTML('afterbegin',selector)
   if(get('.venue')){
     const label=get('.venue').closest('label')
     label.hidden=false
     get('.source').prepend(label)
     get('.venue').onchange=e=>{
       venue=e.target.value;query='';preview=false;again()
       get('.venue')?.focus({preventScroll:true})
     }
   }
 }
 show.requestReview=requestReview
 return show
}
