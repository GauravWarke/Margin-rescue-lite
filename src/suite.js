import {checkQuote} from './core.js'

// A what-if never updates purchase history or a posted credit.
function compareOffer(work,row,model,example){
 const units={kg:['kg','g'],L:['L','ml'],each:['each']}[row.unit]
 if(!units||!(row.use>0&&row.price>0&&row.weekly>0))return
 const panel=document.createElement('details')
 panel.className='offerScenario'
 panel.innerHTML=`<summary>Compare a supplier offer</summary>
   <p></p><div class="offerInputs">
   <label>Delivered pack price (A$)<input inputmode="decimal" name="price"></label>
   <label>Amount in one pack<input inputmode="decimal" name="size"></label>
   <label>Unit<select name="unit">${units.map(unit=>'<option>'+unit+'</option>').join('')}</select></label></div>
   <label class="offerConfirm"><input type="checkbox"> Same product and GST basis</label>
   <div role="status"></div><button type="button">Clear offer</button>`
 work.append(panel)
 const fields=panel.querySelectorAll('[name]'),confirm=panel.querySelector('[type=checkbox]')
 const result=panel.querySelector('[role=status]')
 panel.querySelector('p').textContent=(example?'Example · ':'')+row.item+' · '+row.vendor+' · '+cash(row.price)+'/'+row.unit+' · '+row.use+' '+row.unit+' per week. Assumes the same usage. Excludes whole-pack rounding.'
 const draft=model.offer??={unit:units[0]}
 function show(){
   const {price,size,unit}=draft
   if(!price||!size){result.textContent='Enter a price and pack amount to see the weekly difference.';return}
   const quote=checkQuote({reliable:row.weekly>0,unitB:row.price,displayUnit:row.unit,dimension:({kg:'mass',L:'volume',each:'count'})[row.unit]},
     {price,size,unit,count:1,usage:row.use,verified:confirm.checked})
   if(quote.error){result.textContent=quote.error;return}
   const change=Math.round(quote.weekly*100)
   result.textContent='Offer '+cash(quote.rate)+'/'+row.unit+' · '+(change===0?'No change to the nearest cent':cash(Math.abs(change)/100)+(change<0?' less':' more')+' per week')+'. Estimate only.'
 }
 for(const field of fields){
   field.value=draft[field.name]||''
   field.oninput=()=>{draft[field.name]=field.value.trim();show()}
 }
 confirm.onchange=show
 panel.querySelector('button').onclick=()=>{
   for(const field of fields)draft[field.name]=field.value=field.name==='unit'?units[0]:''
   confirm.checked=false;show();fields[0].focus()
 }
 show()
}

import {priceLiftCents} from './pro-summary.js'
import {studio,proView,priorRates} from './studio.js'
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
 work.querySelector('header').after(host)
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
 return function show(root,records){
   root.querySelector('.workspaceFigure')?.dispose?.()
   const entering=!root.firstElementChild
   const page=root.id,live=latestRows(records)
   const rows=example?sample:live
   const venues=[...new Map(rows.map(r=>[clean(r.venue),r.venue])).entries()]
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
     dashboard(work,records,venue,example,local,selector,again)
   }else if(page==='pro'){
     const view=proView(records,venue,example,local,weeks,legacyTax)
     legacyTax=view.tax
     const rises=view.rises.map(r=>({...r,id:r.evidenceKey||r.id,old:r.baseline,price:r.current,use:r.usage,vendor:r.supplier}))
     const total=view.gross
     const active=rises.find(r=>r.id===chosen)||rises[0]
     const key=JSON.stringify([scope,legacyTax,active?.id])
     const model=models.get(key)||{cost:null}
     models.set(key,model)
     get('.fine').textContent='AUD · Unconfirmed changes stay out of the forecast. Open Studio to review them.'
     work.innerHTML=`<header><div><small>Pro / Supplier costs</small><h2>Cost forecast</h2></div>${rows.length?selector:''}</header>
     <div class="terminal">
     <article class="total"><div class="range" role="group" aria-label="Forecast period">${[1,4,13,52].map(n=>`<button aria-label="${n} week${n===1?'':'s'}" data-term="${n}" aria-pressed="${n===weeks}">${n}w</button>`).join('')}</div>
     <small class="horizon"></small><h2></h2><div class="plot"></div><p class="basis"></p></article>
     <article class="model"><small>Pricing / AUD</small><h3>Cover the rise</h3><p class="itemScope"></p>
     <label>Extra cost per week (A$)<input class="manualCost" type="number" min="0.01" max="10000000" step="0.01" placeholder="Enter an amount"></label>
     <label>Sales per week<input class="units" type="number" min="1" max="1000000" step="1" placeholder="e.g. 500"></label>
     <output aria-live="polite"></output><p>Rounded up to a cent before fees and tax. Sales volume stays constant.</p><button class="clearModel">Reset inputs</button></article>
     <article class="signals"><h3>Supplier increases</h3><p>${rises.length?'Choose an item to calculate its price adjustment.':'Compare two purchases of the same item to see its price change.'}</p>
     ${rises.map((r,i)=>`<button class="rank" data-pick="${i}" aria-pressed="${active===r}"><b>${escape(r.item)}</b><span>${escape(r.vendor)}</span><span>${pct((r.price/r.old-1)*100)}</span><b>${estimate(r)===null?'Usage needed':cash(estimate(r))+'/wk'}</b></button>`).join('')||'<a href="#purchase">Record purchases ↗</a> · '}
     ${active?`<p>${cash(active.old)} → ${cash(active.price)} per ${escape(active.unit)} · ${escape(active.date)} · ${escape(active.ref)}</p>`:''}<a href="#ledger">Cost history ↗</a></article></div>`
     if(active)visualReview(work,page,example,'Unit cost · '+active.item,[
       ['Before',active.old,cash(active.old)+' / '+active.unit],
       ['Now',active.price,cash(active.price)+' / '+active.unit],
       ['Rise',active.price-active.old,pct((active.price/active.old-1)*100)+' per unit']
     ])
     if(active)compareOffer(work,active,model,example)
     const cost=get('.manualCost'),units=get('.units')
     get('.total').insertAdjacentHTML('afterbegin',`<svg class="dial" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="71" fill="none" stroke="#ffda954d" stroke-dasharray="1 3.289" stroke-width="6"/><circle cx="80" cy="80" r="71" fill="none" stroke="#f6cf92" stroke-width="6" pathLength="52" stroke-dasharray="${weeks} 52" transform="rotate(-90 80 80)"/><circle cx="80" cy="80" r="60" fill="#100905aa" stroke="#f6cf9266"/><text x="80" y="84" font-size="38">${weeks}</text><text x="80" y="105" font-size="11">WEEK${weeks===1?'':'S'}</text></svg>`)
     if(view.available.length>1){
       get('.work header').insertAdjacentHTML('beforeend','<label>GST basis<select class="tax">'+view.available.map(k=>'<option value="'+k+'" '+(k===legacyTax?'selected':'')+'>'+({ex:'Excluding GST',inc:'Including GST',free:'GST-free'})[k]+'</option>').join('')+'</select></label>')
       get('.tax').onchange=e=>{legacyTax=e.target.value;again();get('.tax').focus()}
     }
     get('.signals').insertAdjacentHTML('beforeend',view.ranked.map(r=>`<details><summary>${escape(r.item)} · ${r.weekly==null?'Review':cash(r.weekly)+'/wk'}</summary><p>${escape(r.ref)} · ${escape(r.date)} · ${cash(r.current)}/${escape(r.unit)}</p>${priorRates(r)}${r.agreedCents!=null?'<p>Agreed '+cash(r.agreedCents/100)+' · '+escape(r.agreementRef)+'</p>':''}</details>`).join('')+'<button class="openStudio">Review in Studio</button>')
     const picks=[...root.querySelectorAll('[data-pick]')]
     if(picks.length>1){
       const search=finder(picks[0],'Find an increase by item or supplier','pro:'+scope,filterPicks)
       function filterPicks(){
         for(const [i,b] of picks.entries())b.hidden=!search.matches(rises[i].item+' '+rises[i].vendor)
         search.count(picks.filter(b=>!b.hidden).length)
       }
       filterPicks()
     }
     get('.openStudio').onclick=()=>{reviewHere=true;again();get('.studio [data-term]').focus()}
     cost.value=model.cost??((active&&estimate(active)!=null)?estimate(active).toFixed(2):'')
     units.value=volumes.get(key)||''
     let plotted
     function update(){
       const manual=model.cost!==null
       const value=manual?(cost.value&&cost.validity.valid?cost.valueAsNumber:null):active?estimate(active):null
       const forecast=view.confirmed.length?view.gross-view.falls:null
       get('.itemScope').textContent=manual?'Manual scenario · Separate from venue totals':active?'Selected item · '+active.item:'Enter your weekly increase and sales volume.'
       get('.horizon').textContent='Net cost change / '+weeks+(weeks===1?' week':' weeks')
       get('.total').classList.toggle('awaiting',forecast===null)
       get('.total h2').textContent=forecast===null?(view.items.length?'Review your purchases to see the forecast':'See how supplier prices change your costs'):(forecast<0?'−':'')+cash(Math.abs(forecast*weeks))
       const basis=example?'Example · GST unspecified':({ex:'Excluding GST',inc:'Including GST',free:'GST-free'})[legacyTax]
       get('.basis').textContent=basis+' · '+view.confirmed.length+' of '+view.items.length+' estimated · '+(view.items.length-view.confirmed.length+(view.summary?.excluded.unknownTax||0))+' excluded.'+(forecast===null?'':' Weekly rises '+cash(view.gross)+' · falls '+cash(view.falls)+' at constant usage.')
       const plot=get('.plot')
       plot.hidden=!(forecast>0)
       if(forecast>0&&plotted!==forecast){
         plotted=forecast
         const bars=Array.from({length:weeks},(_,i)=>'<i style="height:'+100*(i+1)/weeks+'%" title="Week '+(i+1)+' · '+cash(forecast*(i+1))+'"></i>').join('')
         plot.innerHTML=weeks===1?'<div class="annual">52 weeks at this rate <b>'+cash(forecast*52)+'</b></div>':'<div class="columns" aria-hidden="true">'+bars+'</div><div><span>Week 1 · '+cash(forecast)+'</span><span>Week '+weeks+'</span></div>'
       }
       root.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',!manual&&rises[b.dataset.pick]===active))
       get('.model output').textContent=!cost.value&&!cost.validity.badInput?'Your price adjustment per sale will appear here.':!(value>0)?'Enter a positive weekly cost.':units.valueAsNumber>0&&units.validity.valid?'Add '+cash(priceLiftCents(value,units.valueAsNumber)/100)+' per sale':'Enter how many sales you make per week.'
     }
     cost.oninput=()=>{model.cost=cost.value;update()}
     units.oninput=()=>{volumes.set(key,units.value);update()}
     get('.clearModel').onclick=()=>{model.cost=null;volumes.delete(key);again()}
     update()
     for(const b of root.querySelectorAll('[data-term]'))b.onclick=()=>{weeks=+b.dataset.term;again();get('[data-term="'+weeks+'"]').focus({preventScroll:true})}
     for(const b of root.querySelectorAll('[data-pick]')){
       const amount=estimate(rises[b.dataset.pick])
       if(amount!==null&&total>0)b.style.setProperty('--fraction',100*amount/total+'%')
     }
     root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{model.cost=null;chosen=rises[b.dataset.pick].id;again();get('.units').focus()})
   }else if(page==='teams'){
     const checks=example?[]:analyse(records.filter(r=>!r.sample&&clean(r.venue)===venue)).filter(f=>f.receipt?.pending)
     const all=rows.filter(r=>r.old!==null&&r.price>r.old)
     rises.push(...manualTasks.filter(r=>r.scope===scope))
     work.innerHTML=`<header><div><small>Teams / Shift control</small><h2>Venue handover</h2></div>${selector}</header>
     <div class="places">${venues.map(([key,name],i)=>`<button data-place="${i}" aria-pressed="${key===venue}">${escape(name)} · ${all.filter(r=>clean(r.venue)===key&&task(r).stage!==2).length+manualTasks.filter(r=>r.scope===(example?'demo:':'local:')+key&&task(r).stage!==2).length} open</button>`).join('')}</div>
     <form class="newTask"><input required aria-label="New review" maxlength="90" placeholder="What needs checking?"><button>+ Add review</button></form>
     <div class="lanes">${names.map((name,n)=>`<section><h3>${name} · ${rises.filter(r=>task(r).stage===n).length}</h3>${rises.map((r,i)=>task(r).stage!==n?'':`<article data-taskrow="${i}"><b>${escape(r.item)}</b><p>${r.scope?"Manual review":escape(r.vendor)+" · "+pct((r.price/r.old-1)*100)}</p><label>Reviewer<input maxlength="60" value="${escape(task(r).owner)}" placeholder="Name"></label><label>Status<select>${names.map((s,j)=>'<option '+(j===n?'selected':'')+'>'+s+'</option>').join('')}</select></label></article>`).join('')||''}</section>`).join('')}</div>`
     for(const card of work.querySelectorAll('[data-taskrow]')){
       const row=rises[Number(card.dataset.taskrow)]
       if(row.scope)continue
       const evidence=document.createElement('details')
       evidence.innerHTML='<summary>Check the figures</summary>'
       const facts=document.createElement('p')
       facts.textContent=[row.ref,row.date,basisName(row.tax),'Unit price '+cash(row.old)+' → '+cash(row.price)+' / '+row.unit,
         estimate(row)===null?'Check evidence and weekly usage':'Weekly increase '+cash(estimate(row))+' at '+row.use+' '+row.unit,
         'Posted credits '+cash((row.posted||0)/100),'Open credit balance '+cash((row.balance||0)/100)].filter(Boolean).join(' · ')
       evidence.append(facts);card.append(evidence)
     }
     if(checks.length)get('.newTask').insertAdjacentHTML('beforebegin','<details><summary>Delivery checks · '+checks.length+'</summary>'+checks.map(({l,r,receipt},i)=>'<p>'+escape(l.b.item)+' · '+escape(r.ref)+' · '+(receipt.substitution==='pending'?'Substitution under review':receipt.missing?cash(receipt.held/100)+' under review':'Quantity mismatch')+' <a href="#ledger" data-receipt="'+i+'">Check delivery</a></p>').join('')+'</details>')
     root.querySelectorAll('[data-receipt]').forEach(link=>link.onclick=()=>{
       const f=checks[Number(link.dataset.receipt)]
       root.dispatchEvent(new CustomEvent('receipt-review',{detail:{id:f.r.id,index:f.r.lines.indexOf(f.l)}}))
     })
     get('.newTask').onsubmit=e=>{
       e.preventDefault()
       const item=get('.newTask input').value.trim()
       if(!item)return
       filters.delete('teams:'+scope);laneFocus=-1
       manualTasks.push({item,scope,id:'custom-'+manualTasks.length})
       filter='all';again();get('.newTask input').focus()
     }
     get('header label').hidden=true
     get('.places').insertAdjacentHTML('beforebegin','<small>VENUES</small>')
     const done=rises.filter(r=>task(r).stage===2).length
     get('.lanes').insertAdjacentHTML('beforebegin',`<div class="queue"><label>Show <select class="filter"><option value="all">All tasks</option><option value="open">Open only</option><option value="free">Unassigned</option><option value="due">Overdue</option></select></label><span>${done} / ${rises.length} reviewed</span><div class="flowTrack" aria-hidden="true">${names.map((_,i)=>'<i style="width:'+100*rises.filter(r=>task(r).stage===i).length/(rises.length||1)+'%"></i>').join('')}</div></div>`)
     if(rises.length)visualReview(work,page,example,'All reviews at this venue',names.map((label,i)=>{
       const count=rises.filter(row=>task(row).stage===i).length
       return [label,count,count+' of '+rises.length]
     }))
     const board=get('.lanes')
     if(!rises.length){
       get('.newTask').insertAdjacentHTML('beforebegin','<p class="firstReview">Add a review for this venue, then assign a reviewer and a due date.</p>')
       board.hidden=get('.queue').hidden=true
     }
     board.insertAdjacentHTML('beforebegin','<div class="switchLane" role="group" aria-label="Focus on a review stage"></div>')
     const strip=get('.switchLane')
     strip.hidden=!rises.length
     function focusStage(index,animate=true){
       laneFocus=index
       board.classList.toggle('focused',index>=0)
       Array.from(board.children).forEach((col,i)=>{
         col.hidden=index>=0&&index!==i
         if(animate&&!col.hidden)play(col,[{transform:'translateX(-12px)',opacity:.45},{transform:'none',opacity:1}],210)
       })
       Array.from(strip.children).forEach((b,i)=>b.setAttribute('aria-pressed',index===i-1))
     }
     ;['Full board',...names].forEach((name,i)=>{
       const b=document.createElement('button')
       b.textContent=name
       b.onclick=()=>focusStage(i-1)
       strip.append(b)
     })
     focusStage(laneFocus,false)
     let dragging
     for(const [index,lane] of [...root.querySelectorAll('.lanes section')].entries()){
       lane.ondragover=e=>{if(dragging){e.preventDefault();lane.classList.add('over')}}
       lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over')}
       lane.ondrop=e=>{
         e.preventDefault()
         lane.classList.remove('over')
         if(!dragging)return
         const select=dragging.querySelector('select')
         if(index!==select.selectedIndex){select.selectedIndex=index;select.onchange()}
       }
       for(const card of lane.querySelectorAll('article')){
         card.draggable=true
         card.ondragstart=e=>{dragging=card;e.dataTransfer.setData('text/plain','review')}
         card.ondragend=()=>{dragging=null;root.querySelectorAll('.over').forEach(l=>l.classList.remove('over'))}
       }
     }
     const findTask=rises.length>1?finder(get('.queue'),'Find a review by item or reviewer','teams:'+scope,()=>applyFilter()):null
     const applyFilter=()=>{
       let visibleCount=0
       const today=new Date().toLocaleDateString('sv-SE')
       for(const lane of root.querySelectorAll('.lanes section')){
         let count=0
         for(const card of lane.querySelectorAll('[data-taskrow]')){
           const r=rises[card.dataset.taskrow],t=task(r)
           const late=t.stage!==2&&!!deadlines.get(r.id)&&deadlines.get(r.id)<today
           card.classList.toggle('late',late)
           card.hidden=!(filter==='all'||filter==='open'&&t.stage!==2||filter==='free'&&!t.owner.trim()||filter==='due'&&late)
           if(findTask&&!findTask.matches(r.item+' '+t.owner))card.hidden=true
           if(!card.hidden){count++;visibleCount++}
         }
         lane.querySelector('h3').textContent=names[[...lane.parentElement.children].indexOf(lane)]+' · '+count
         if(!lane.querySelector('p.emptyLane'))lane.insertAdjacentHTML('beforeend','<p class="emptyLane">No tasks here</p>')
         lane.querySelector('.emptyLane').hidden=!!count
       }
       findTask?.count(visibleCount)
     }
     get('.filter').value=filter
     get('.filter').onchange=e=>{filter=e.target.value;applyFilter()}
     root.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{venue=venues[b.dataset.place][0];again()})
     root.querySelectorAll('[data-taskrow]').forEach(card=>{
       const row=rises[card.dataset.taskrow],name=card.querySelector('input'),status=card.querySelector('select')
       if(row.posted)card.insertAdjacentHTML('beforeend','<p>Posted credit '+cash(row.posted/100)+'</p>')
       card.insertAdjacentHTML('beforeend',`<label>Due date<input type="date" value="${deadlines.get(row.id)||''}"></label>`)
       card.querySelector('[type=date]').onchange=e=>{deadlines.set(row.id,e.target.value);applyFilter()}
       name.onchange=()=>{if(filter!=='free')applyFilter()}
       name.oninput=()=>tasks.set(row.id,{owner:name.value,stage:status.selectedIndex})
       status.onchange=()=>{
         const from=card.getBoundingClientRect()
         name.oninput();again()
         const next=get('[data-taskrow="'+card.dataset.taskrow+'"]')
         if(next.hidden){get('.filter').focus();return}
         const to=next.getBoundingClientRect()
         const dx=from.left-to.left,dy=from.top-to.top
         next.querySelector('select').focus({preventScroll:true})
         if(to.bottom<0||to.top>innerHeight){next.scrollIntoView({block:'nearest',behavior:'instant'});return}
         play(next,[{transform:`translate(${dx}px,${dy}px)`,zIndex:3},{transform:`translate(${dx*.52}px,${dy*.52-14}px) rotate(-1deg)`,offset:.4,zIndex:3},{transform:'none',zIndex:3}],430)
       }
     })
     applyFilter()
   }else{
     const name=venue?venues.find(([key])=>key===venue)[1]:draftTitle||'Weekly review'
     const lines=rises.map(r=>[r.item,r.vendor,r.date,r.ref,basisName(r.tax),estimate(r)===null?'Check evidence and usage':cash(estimate(r))+'/week',names[task(r).stage],task(r).owner,deadlines.get(r.id),r.posted?'Posted credit '+cash(r.posted/100):''].filter(Boolean).join(' · '))
     work.innerHTML=`<header><div><small>Partners / Advisory</small><h2>The weekly brief.</h2></div><button class="export">Download brief ↓</button></header>
     <div class="casebook"><aside><label>Find a venue<input class="search" type="search" value="${escape(query)}"></label>${venues.map(([key,n],i)=>`<button data-client="${i}" aria-pressed="${key===venue}">${escape(n)}</button>`).join('')}<p>Local venues only. Client accounts are not connected.</p></aside>
     <article><small>${example?'EXAMPLE · ':''}CONFIDENTIAL · AUD</small><h2>${escape(name)}</h2><p>${rises.length?rises.length+' increases · '+known.length+' estimated · '+(known.length?weeklyText:'Usage needed'):''}</p>
     ${lines.map(l=>'<p class="line">'+escape(l)+'</p>').join('')||'<p>No supplier increases recorded.</p>'}
     <label>Advice and agreed next steps<textarea rows="4" maxlength="2000" placeholder="Record the follow-up for this venue"></textarea></label></article></div>`
     if(!preview&&rises.length)visualReview(work,page,example,'Weekly estimate coverage',[
       ['Rises',rises.length,rises.length+' price increases'],
       ['Estimated',known.length,known.length+' with weekly estimates'],
       ['Check',rises.length-known.length,(rises.length-known.length)+' need evidence or usage']
     ])
     const sheet=get('.casebook article')
     const stamp=new Date().toLocaleDateString('en-AU')
     const basis='Prepared '+stamp+' · Latest supplier prices at fixed weekly usage. Missing usage, decreases and posted credits excluded from forecasts.'
     const basisNode=document.createElement('p')
     basisNode.textContent=basis
     sheet.querySelector('h2').after(basisNode)
     const version=()=>JSON.stringify([stamp,scope,sheet.querySelector('h2').textContent,lines,local,notes.get(scope),notes.get('firm:'+scope)])
     const warning=document.createElement('p')
     warning.setAttribute('role','status')
     get('.export').after(warning)
     function checkReview(){
       const valid=reviewed.get(scope)===version()
       get('.export').disabled=!valid
       warning.textContent=valid?'':reviewed.has(scope)?'Brief changed. Review again before downloading.':'Preview and review before downloading.'
       if(get('.print'))get('.print').disabled=!valid
       return valid
     }
     work.oninput=()=>checkReview()
     if(total>0)basisNode.insertAdjacentHTML('afterend',`<div class="breakdown"><small>Share of weekly increase</small>${known.map(r=>'<div><span>'+escape(r.item)+'</span><b>'+cash(estimate(r))+'</b><i style="width:'+100*estimate(r)/total+'%"></i></div>').join('')}</div>`)
     const side=get('aside')
     if(!venue){
       side.innerHTML='<label>Brief title<input class="search" maxlength="80" placeholder="Business or review name"></label><p>Start with a title or load an example.</p>'
       get('.search').value=draftTitle
       get('.search').oninput=e=>{draftTitle=e.target.value;sheet.querySelector('h2').textContent=draftTitle||'Weekly review'}
     }
     if(!preview){
       side.insertAdjacentHTML('beforeend','<label>Prepared by<input class="firm" maxlength="72" placeholder="Adviser or firm"></label>')
       get('.firm').value=notes.get('firm:'+scope)||''
       get('.firm').oninput=e=>{notes.set('firm:'+scope,e.target.value);get('.credit').textContent=e.target.value}
     }
     sheet.insertAdjacentHTML('afterbegin','<strong class="credit"></strong>')
     get('.credit').textContent=notes.get('firm:'+scope)||''
     const editor=sheet.querySelector('label')
     if(!preview)side.append(editor)
     side.insertAdjacentHTML('afterbegin','<h3>Edit brief</h3>')
     if(!preview)sheet.insertAdjacentHTML('beforeend','<h3>Recommendations</h3><p class="written"></p>')
     get('.export').insertAdjacentHTML('beforebegin',`<button class="proof">${preview?'Edit brief':'Preview brief'}</button>`)
     get('.proof').onclick=()=>{preview=!preview;again();get('.proof').focus({preventScroll:true})
       play(get('.casebook article'),[{transform:'perspective(1250px) rotateY(-6deg) translateY(6px)',opacity:.55},{transform:'none',opacity:1}],300)}
     sheet.classList.toggle('proofing',preview)
     if(preview){
       get('.proof').insertAdjacentHTML('afterend','<button class="typeSize" aria-label="Larger reading text">Aa +</button>')
       const resize=()=>{
         sheet.classList.toggle('largePrint',largePrint)
         get('.typeSize').setAttribute('aria-pressed',largePrint)
         get('.typeSize').textContent=largePrint?'Aa −':'Aa +'
       }
       get('.typeSize').onclick=()=>{largePrint=!largePrint;resize()}
       resize()
     }
     if(preview){
       sheet.querySelector('label').hidden=true
       sheet.insertAdjacentHTML('beforeend','<h3>Advice and next steps</h3><p class="written"></p>')
       get('.written').textContent=notes.get(scope)||'No advice recorded.'
       get('.export').insertAdjacentHTML('beforebegin','<button class="print">Print / PDF</button>')
       get('.print').onclick=()=>{if(checkReview())window.print()}
       const approve=document.createElement('button')
       approve.textContent='Mark brief reviewed'
       approve.onclick=()=>{reviewed.set(scope,version());checkReview();approve.textContent='Reviewed'}
       get('.export').before(approve)
     }
     const search=get('.search'),note=get('textarea')
     note.value=notes.get(scope)||''
     if(!preview)get('.written').textContent=note.value||'Add a recommendation in the editor.'
     note.oninput=()=>{notes.set(scope,note.value);get('.written').textContent=note.value||'Add a recommendation in the editor.'}
     const buttons=root.querySelectorAll('[data-client]')
     buttons.forEach(b=>b.onclick=()=>{venue=venues[b.dataset.client][0];query='';preview=false;again();get('[data-client="'+b.dataset.client+'"]').focus({preventScroll:true});play(get('.casebook article'),[{transform:'translateY(14px) rotate(.7deg)',opacity:.4},{transform:'none',opacity:1}])})
     get('aside').insertAdjacentHTML('beforeend','<p class="miss" role="status" hidden>No venues match. Clear the search to see all venues.</p>')
     if(venue)search.oninput=()=>{query=search.value;buttons.forEach(b=>b.hidden=!clean(b.textContent).includes(clean(query)));get('.miss').hidden=[...buttons].some(b=>!b.hidden)}
     if(venue)search.oninput()
     checkReview()
     get('.export').onclick=()=>{
       if(!checkReview())return
       const content=[basis,get('.credit').textContent,example?'EXAMPLE · Fictional data':'Private venue review',sheet.querySelector('h2').textContent,'AUD · Weekly increases only · '+known.length+' of '+rises.length+' estimated',known.length?weeklyText:'No estimate',...lines,'Advice',note.value].join('\n')
       const a=document.createElement('a')
       a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}));a.download='venue-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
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
}
