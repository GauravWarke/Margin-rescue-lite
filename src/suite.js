import {analyse,clean} from './monitor.js'
const cash=n=>'A$'+n.toFixed(2)
const pct=n=>(n>0?'+':'')+n.toFixed(1)+'%'
const escape=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const sample=[
 ['Carlton','Espresso beans','North Roast',34,34/0.9,10,'kg'],
 ['Carlton','Almond meal','Mill House',14.5,16.8,4,'kg'],
 ['Richmond','Butter','Dairy Lane',9,10,14,'kg'],
 ['Richmond','Full cream milk','Dairy Lane',2,2.12,80,'L'],
 ['Brunswick','Bread flour','Mill House',1.3,1.3,15,'kg']
].map(([venue,item,vendor,old,price,use,unit],i)=>({venue,item,vendor,old,price,unit,use,date:'2026-12-18',id:'demo'+i,ref:'DEMO-'+(i+1)}))

export function latestRows(records){
 const seen=new Set(),rows=[]
 for(const f of analyse(records.filter(r=>!r.sample))){
   if(seen.has(f.track))continue
   seen.add(f.track)
   const {r,l,m}=f
   rows.push({venue:r.venue,vendor:r.vendor,item:l.b.item,unit:m.displayUnit,date:r.date,ref:r.ref,
     old:l.a===null?null:m.unitA,price:m.unitB,use:l.usage,id:JSON.stringify([r.id,r.lines.indexOf(l),r.date,m.unitB])})
 }
 return rows
}
export function estimate(row){
 return row.old===null||row.use==null?null:(row.price-row.old)*row.use
}
function play(node,frames,duration=340,delay=0){
 if(!node||document.documentElement.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 node.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.19,.76,.26,1)'})
}

function opening(page){
 const copy={
   pro:['Supplier costs','What changed per sale?','See which prices rose, then model the adjustment needed to cover them.','Explore the forecast'],
   teams:['Venue operations','Keep every review moving.','Assign price checks, set deadlines and see what still needs attention at each location.','Try the review board'],
   partners:['Advisory desk','From purchases to a clear brief.','Review the numbers for one venue, add your recommendations and prepare a private report.','Preview a venue brief']
 }[page]
 return `<section class="scene">
   <div class="set" aria-hidden="true"><i></i><i></i><i></i></div>
   <div class="filmCopy"><small>${copy[0]}</small><h2>${copy[1]}</h2><p>${copy[2]}</p>
   <div class="pathsFilm"><button class="toggle">${copy[3]} →</button><a href="#purchase">Record a purchase</a></div>
   <span>Examples use fictional venues.</span></div></section>`
}

export function suite(){
 let example=false,venue='',chosen='',query='',weeks=1,filter='all',preview=false
 const deadlines=new Map()
 const tasks=new Map(),notes=new Map(),volumes=new Map()
 return function show(root,records){
   const entering=!root.firstElementChild
   const page=root.id,live=latestRows(records)
   const rows=example?sample:live
   const venues=[...new Map(rows.map(r=>[clean(r.venue),r.venue])).entries()]
   if(!venues.some(([key])=>key===venue))venue=venues[0]?.[0]||''
   const local=rows.filter(r=>clean(r.venue)===venue)
   const rises=local.filter(r=>r.old!==null&&r.price>r.old).sort((a,b)=>(estimate(b)??-1)-(estimate(a)??-1))
   const known=rises.filter(r=>estimate(r)!==null)
   const total=known.reduce((n,r)=>n+estimate(r),0)
   const scope=(example?'demo:':'local:')+venue
   const task=r=>tasks.get(r.id)||{owner:'',stage:0}
   const names=['To review','In progress','Reviewed']
   const get=s=>root.querySelector(s)
   const again=()=>show(root,records)
   const selector='<label>Venue <select class="venue">'+venues.map(([key,name])=>'<option value="'+escape(key)+'" '+(key===venue?'selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label>'
   const brand={pro:'Pro',teams:'Teams',partners:'Partners'}[page]
   root.innerHTML=`<div class="identity"><a href="#home">Margin Rescue</a><b>${brand}</b></div><nav aria-label="Product workspace"><a href="#shelf">Lite</a>${['pro','teams','partners'].map(key=>'<a href="#'+key+'" '+(key===page?'aria-current="page"':'')+'>'+key+'</a>').join('')}<a href="#settings">Settings</a><button class="help">Ask Rescue</button></nav>
   ${rows.length?`<div class="source"><strong>${example?'Example · Fictional venues':'Local · Saved purchases'}</strong><button class="toggle">${example?'Use my records':'Try example venues'}</button></div>`:''}
   <div class="work">${rows.length?'':opening(page)}</div>
   <p class="fine">Preview · AUD · Latest saved line per supplier, product and GST basis. Weekly increases exclude decreases and missing quantities. Assignments and notes stay in this tab until reload.</p>`
   get('.help').onclick=()=>document.getElementById('askGuide').click()
   get('.toggle').onclick=()=>{
     example=!example;query='';preview=false;filter='all';again()
     get('.toggle').focus({preventScroll:true})
     play(get('.work'),[{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'none'}])
   }
   const work=get('.work')
   if(page==='teams')get('nav').insertAdjacentHTML('afterbegin','<small>WORKSPACES</small>')
   if(page==='partners')get('nav').setAttribute('aria-label','Advisory navigation')
   if(!rows.length)root.dataset.empty='yes'
   else delete root.dataset.empty
   if(!rows.length){
     for(const [i,node] of [...root.querySelectorAll('.filmCopy>*')].entries()){
       play(node,[{opacity:.1,transform:'translateY(14px)'},{opacity:1,transform:'none'}],410,i*42)
     }
     return
   }
   if(page==='pro'){
     const active=rises.find(r=>r.id===chosen)||rises[0]
     work.innerHTML=`<header><div><small>PRO / COST ANALYSIS</small><h2>Price movements</h2></div>${selector}</header>
     <article class="total"><small>Estimated extra per week</small><h2>${known.length?cash(total):'—'}</h2>${known.length} of ${rises.length} rises have usage estimates</article>
     <div class="split"><article><h3>Highest weekly impact</h3>${rises.map((r,i)=>`<button class="rank" data-pick="${i}" aria-pressed="${active===r}"><span>${escape(r.item)}<small>${escape(r.vendor)}</small></span><b>${estimate(r)===null?'Usage needed':cash(estimate(r))}</b></button>`).join('')||'<p>No comparable price increases yet.</p>'}</article>
     <article><h3>Price adjustment</h3>${active?`<p>${escape(active.item)} · ${pct((active.price/active.old-1)*100)}</p><p>${cash(active.old)} → ${cash(active.price)} per ${escape(active.unit)}<br>${escape(active.date)} · ${escape(active.ref)}</p>
     <label>Weekly sales to spread this rise across<input type="number" min="1" max="1000000" step="1" class="units" value="${volumes.get(active.id)||''}" placeholder="Units sold"></label><output aria-live="polite"></output><p>Rounds up to a cent before fees and tax. Assumes unchanged sales.</p>`:'<p>Check a supplier with two comparable orders.</p>'}<a href="#ledger">Review cost history →</a></article></div>`
     get('.total').innerHTML=`<div><small>Extra cost · ${weeks===1?'weekly':weeks+' weeks'}</small><h2>${known.length?cash(total*weeks):'—'}</h2><span>${known.length} of ${rises.length} increases estimated</span></div>
     <div class="forecast"><div class="range">${[1,4,13,52].map(n=>`<button data-term="${n}" aria-pressed="${n===weeks}">${n}w</button>`).join('')}</div>
     <div class="bars" aria-label="Projected cost at 1, 4, 13 and 52 weeks">${known.length?[1,4,13,52].map(n=>`<i data-now="${n===weeks}" style="height:${100*n/52}%" title="${cash(total*n)}"><span>${n}w</span></i>`).join(''):''}</div>
     <small>Compare periods at unchanged weekly usage</small></div>`
     for(const b of root.querySelectorAll('[data-term]'))b.onclick=()=>{weeks=+b.dataset.term;again();get('[data-term="'+weeks+'"]').focus({preventScroll:true})
       play(get('.total h2'),[{opacity:.15,transform:'translateY(10px)'},{opacity:1,transform:'none'}])
       play(get('.bars [data-now=true]'),[{filter:'brightness(1.8)'},{filter:'none'}],500)}
     for(const b of root.querySelectorAll('[data-pick]')){
       const amount=estimate(rises[b.dataset.pick])
       if(amount!==null&&total>0)b.style.setProperty('--fraction',100*amount/total+'%')
     }
     root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{chosen=rises[b.dataset.pick].id;again();get('.rank[aria-pressed=true]').focus({preventScroll:true});play(get('.split article:last-child'),[{opacity:.4,transform:'translateX(12px)'},{opacity:1,transform:'none'}])})
     if(active){
       const units=get('.units')
       units.oninput=()=>{
         const amount=estimate(active)
         const valid=units.validity.valid&&units.valueAsNumber>0
         volumes.set(active.id,valid?units.valueAsNumber:null)
         get('output').textContent=amount===null?'Add weekly usage in the cost monitor.':valid?'Add '+cash(Math.ceil(amount*100/units.valueAsNumber-1e-9)/100)+' per sale':'Enter a whole sales quantity.'
       }
       units.oninput()
     }
   }else if(page==='teams'){
     const all=rows.filter(r=>r.old!==null&&r.price>r.old)
     work.innerHTML=`<header><div><small>TEAMS / OPERATIONS</small><h2>Venue review board</h2></div>${selector}</header>
     <div class="places">${venues.map(([key,name],i)=>`<button data-place="${i}" aria-pressed="${key===venue}">${escape(name)} · ${all.filter(r=>clean(r.venue)===key&&task(r).stage!==2).length} open</button>`).join('')}</div>
     <p>Assign a review locally. No invitations or messages are sent.</p>
     <div class="lanes">${names.map((name,n)=>`<section><h3>${name} · ${rises.filter(r=>task(r).stage===n).length}</h3>${rises.map((r,i)=>task(r).stage!==n?'':`<article data-taskrow="${i}"><b>${escape(r.item)}</b><p>${escape(r.vendor)} · ${pct((r.price/r.old-1)*100)}</p><label>Reviewer<input maxlength="60" value="${escape(task(r).owner)}" placeholder="Name"></label><label>Status<select>${names.map((s,j)=>'<option '+(j===n?'selected':'')+'>'+s+'</option>').join('')}</select></label></article>`).join('')||''}</section>`).join('')}</div>`
     get('header label').hidden=true
     get('.places').insertAdjacentHTML('beforebegin','<small>VENUES</small>')
     const done=rises.filter(r=>task(r).stage===2).length
     get('.lanes').insertAdjacentHTML('beforebegin',`<div class="queue"><label>Show <select class="filter"><option value="all">All tasks</option><option value="open">Open only</option><option value="free">Unassigned</option><option value="due">Overdue</option></select></label><span>${done} / ${rises.length} reviewed</span><progress value="${done}" max="${rises.length||1}"></progress></div>`)
     const applyFilter=()=>{
       const today=new Date().toLocaleDateString('sv-SE')
       for(const lane of root.querySelectorAll('.lanes section')){
         let count=0
         for(const card of lane.querySelectorAll('[data-taskrow]')){
           const r=rises[card.dataset.taskrow],t=task(r)
           const late=t.stage!==2&&!!deadlines.get(r.id)&&deadlines.get(r.id)<today
           card.classList.toggle('late',late)
           card.hidden=!(filter==='all'||filter==='open'&&t.stage!==2||filter==='free'&&!t.owner.trim()||filter==='due'&&late)
           if(!card.hidden)count++
         }
         lane.querySelector('h3').textContent=names[[...lane.parentElement.children].indexOf(lane)]+' · '+count
         if(!lane.querySelector('p.emptyLane'))lane.insertAdjacentHTML('beforeend','<p class="emptyLane">No tasks here</p>')
         lane.querySelector('.emptyLane').hidden=!!count
       }
     }
     get('.filter').value=filter
     get('.filter').onchange=e=>{filter=e.target.value;applyFilter()}
     root.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{venue=venues[b.dataset.place][0];again()})
     root.querySelectorAll('[data-taskrow]').forEach(card=>{
       const row=rises[card.dataset.taskrow],name=card.querySelector('input'),status=card.querySelector('select')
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
     const name=venues.find(([key])=>key===venue)[1]
     const lines=rises.map(r=>[r.item,r.vendor,r.date,r.ref,estimate(r)===null?'Usage missing':cash(estimate(r))+'/week',names[task(r).stage]].join(' · '))
     work.innerHTML=`<header><div><small>PARTNERS / ADVISORY</small><h2>Review brief</h2></div><button class="export">Download brief ↓</button></header>
     <div class="casebook"><aside><label>Find a venue<input class="search" type="search" value="${escape(query)}"></label>${venues.map(([key,n],i)=>`<button data-client="${i}" aria-pressed="${key===venue}">${escape(n)}</button>`).join('')}<p>Local venues only. Client accounts are not connected.</p></aside>
     <article><small>${example?'EXAMPLE · ':''}CONFIDENTIAL · AUD</small><h2>${escape(name)}</h2><p>${rises.length} increases · ${known.length} estimated · ${known.length?cash(total)+'/week':'No weekly estimate'}</p>
     ${lines.map(l=>'<p class="line">'+escape(l)+'</p>').join('')||'<p>No price rises to review.</p>'}
     <label>Advice and agreed next steps<textarea rows="4" maxlength="2000" placeholder="Record the follow-up for this venue"></textarea></label></article></div>`
     const sheet=get('.casebook article')
     get('.export').insertAdjacentHTML('beforebegin',`<button class="proof">${preview?'Edit brief':'Preview brief'}</button>`)
     get('.proof').onclick=()=>{preview=!preview;again();get('.proof').focus({preventScroll:true})
       play(get('.casebook article'),[{transform:'perspective(1250px) rotateY(-12deg) translateY(6px)',opacity:.55},{transform:'none',opacity:1}],460)}
     sheet.classList.toggle('proofing',preview)
     if(preview){
       sheet.querySelector('label').hidden=true
       sheet.insertAdjacentHTML('beforeend','<h3>Advice and next steps</h3><p class="written"></p>')
       get('.written').textContent=notes.get(scope)||'No advice recorded.'
       get('.export').insertAdjacentHTML('beforebegin','<button class="print">Print / PDF</button>')
       get('.print').onclick=()=>window.print()
     }
     const search=get('.search'),note=get('textarea')
     note.value=notes.get(scope)||''
     note.oninput=()=>notes.set(scope,note.value)
     const buttons=root.querySelectorAll('[data-client]')
     buttons.forEach(b=>b.onclick=()=>{venue=venues[b.dataset.client][0];preview=false;again();play(get('.casebook article'),[{transform:'translateY(14px) rotate(.7deg)',opacity:.4},{transform:'none',opacity:1}])})
     get('aside').insertAdjacentHTML('beforeend','<p class="miss" hidden>No venues match.</p>')
     search.oninput=()=>{query=search.value;buttons.forEach(b=>b.hidden=!clean(b.textContent).includes(clean(query)));get('.miss').hidden=[...buttons].some(b=>!b.hidden)}
     search.oninput()
     get('.export').onclick=()=>{
       const content=[example?'EXAMPLE · Fictional data':'Private venue review',name,'AUD · Weekly increases only · '+known.length+' of '+rises.length+' estimated',known.length?cash(total)+'/week':'No estimate',...lines,'Advice',note.value].join('\n')
       const a=document.createElement('a')
       a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}));a.download='venue-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
     }
   }
   if(entering){
     const target={pro:'.bars i',teams:'.lanes>section',partners:'.casebook article'}[page]
     root.querySelectorAll(target).forEach((node,i)=>play(node,[{opacity:.3,transform:page==='pro'?'scaleY(.12)':page==='partners'?'perspective(1000px) rotateY(-8deg)':'translateY(18px)'},{opacity:1,transform:'none'}],410,55*i))
   }
   if(get('.venue'))get('.venue').onchange=e=>{venue=e.target.value;again()}
 }
}
