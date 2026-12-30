import {downloadNote} from './report.js'
import {clean} from './monitor.js'

// Index is part of v3 shift backups. Append only.
export const profiles=[
 {name:'Café',tip:'Start with beans in grams and the dose for one coffee.'},
 {name:'Bakery',tip:'Enter flour used per batch and the number of saleable rolls.'},
 {name:'Grocery brand',tip:'Include the pouch and label in the cost of each retail pack.'}
]
export function directory(records,venue){
 const venues=new Map(),suppliers=new Map()
 for(const r of records){
   if(r.sample!==false||!r.venue?.trim()||!r.vendor?.trim())continue
   const key=clean(r.venue)
   venues.set(key,r.venue.trim())
   if(key===clean(venue))suppliers.set(clean(r.vendor),r.vendor.trim())
 }
 return {venues:[...venues.values()].sort(),suppliers:[...suppliers.values()].sort()}
}

import {validate,documentKey} from './monitor.js'

// JSONB may return object fields in a different order.
function canonical(record){
 return JSON.stringify(record,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
   ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
export function reviewHistory(current,incoming){
 validate(current)
 validate(incoming)
 const byId=new Map(current.map(r=>[r.id,r]))
 const byDocument=new Map(current.map(r=>[documentKey(r),r]))
 const additions=[],duplicates=[],conflicts=[]
 for(const row of incoming){
   const prior=byId.get(row.id)||byDocument.get(documentKey(row))
   if(!prior)additions.push(row)
   else if(canonical(prior)===canonical(row))duplicates.push(row)
   else conflicts.push(row)
 }
 // Never split a linked credit or reversal across a partial import.
 let merged=null,warning=''
 if(conflicts.length)warning='Matching references or IDs have different records. Check both copies before replacing anything.'
 else if(additions.length){
   try{
     const next=validate([...current,...additions])
     if(JSON.stringify({version:1,records:next}).length>4000000)throw Error()
     merged=next
   }catch{warning='These histories cannot be combined. Check credit references and history limits.'}
 }
 return {merged,additions,duplicates,conflicts,warning}
}

export function reviewSchedule(records,days,today){
 if(!Number.isInteger(days)||days<1||days>365)throw Error('Choose 1–365 days.')
 const latest=new Map()
 for(const r of records){
   if(r.sample!==false)continue
   const key=JSON.stringify([clean(r.venue),clean(r.vendor),r.tax])
   if(!latest.has(key)||latest.get(key).date<r.date)latest.set(key,r)
 }
 return [...latest.values()].map(row=>{
   const due=new Date(Date.parse(row.date)+days*86400000).toISOString().slice(0,10)
   return {row,due,ready:due<=today}
 }).sort((a,b)=>a.due.localeCompare(b.due))
}

export function renderHandover({shiftLog,example,analyse,records,rows,rises,manualTasks,scope,work,selector,venues,escape,task,names,pct,basisName,cash,estimate,get,root,filters,again,visualReview,page,play,finder,deadlines,tasks,state}){
  const checks=example?[]:analyse(records.filter(r=>!r.sample&&clean(r.venue)===state.venue)).filter(f=>f.receipt?.pending)
  const all=rows.filter(r=>r.old!==null&&r.price>r.old)
  rises.push(...manualTasks.filter(r=>r.scope===scope))
  work.innerHTML=`<header><div><small>Teams / Shift control</small><h2>Venue handover</h2></div>${selector}</header>
  <div class="places">${venues.map(([key,name],i)=>`<button data-place="${i}" aria-pressed="${key===state.venue}">${escape(name)} · ${all.filter(r=>clean(r.venue)===key&&task(r).stage!==2).length+manualTasks.filter(r=>r.scope===(example?'demo:':'local:')+key&&task(r).stage!==2).length} open</button>`).join('')}</div>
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
  const shift=shiftLog.get(scope)||{history:[],note:'',lead:''}
  shiftLog.set(scope,shift)
  const log=document.createElement('details')
  log.className='reviewLog'
  log.innerHTML='<summary>Shift checklist & handover</summary><p role="status"></p><label>Next shift<input maxlength="250" placeholder="What needs attention?"></label><label>Reviewed by<input maxlength="60" placeholder="Shift lead"></label><button>Record handover</button><small> This tab only · no notification sent</small><ol></ol>'
  get('.newTask').before(log)
  const [note,lead]=log.querySelectorAll('input')
  note.value=shift.note;lead.value=shift.lead
  function refresh(){
    const open=rises.filter(r=>task(r).stage!==2),now=new Date().toLocaleDateString('sv-SE')
    const report=open.length+' open · '+open.filter(r=>!task(r).owner.trim()).length+' unassigned · '+open.filter(r=>deadlines.get(r.id)&&deadlines.get(r.id)<now).length+' overdue · '+checks.length+' delivery checks'
    log.querySelector('p').textContent=report
    shift.note=note.value;shift.lead=lead.value
    log.querySelector('button').disabled=!shift.note.trim()||!shift.lead.trim()
    log.querySelector('ol').replaceChildren(...shift.history.map(text=>{const li=document.createElement('li');li.textContent=text;return li}))
    return report
  }
  const saveLog=document.createElement('button')
  saveLog.textContent='Download shift handover (.txt)'
  saveLog.onclick=()=>{
    const venueName=venues.find(([key])=>key===state.venue)?.[1]||'My workspace'
    const lines=rises.filter(r=>task(r).stage!==2).map(r=>[
      r.item,task(r).owner||'Unassigned',deadlines.get(r.id)||'No due date'
    ].join(' · '))
    downloadNote('shift-handover.txt',[example?'EXAMPLE · Fictional data':'Private handover',venueName,new Date().toLocaleString(),
      refresh(),'Open reviews',...lines,'Recorded handovers',...shift.history])
  }
  log.append(saveLog)
  log.oninput=refresh;log.ontoggle=refresh
  work.onchange=refresh
  log.querySelector('button').onclick=()=>{
    const report=refresh()
    shift.history.unshift(new Date().toLocaleString()+' · '+shift.lead+' · '+report+' — '+shift.note)
    note.value='';lead.value='';refresh();note.focus()
  }
  refresh()
  get('.newTask').onsubmit=e=>{
    e.preventDefault()
    const item=get('.newTask input').value.trim()
    if(!item)return
    filters.delete('teams:'+scope);state.laneFocus=-1
    manualTasks.push({item,scope,id:'custom-'+manualTasks.length})
    state.filter='all';again();get('.newTask input').focus()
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
    state.laneFocus=index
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
  focusStage(state.laneFocus,false)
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
        card.hidden=!(state.filter==='all'||state.filter==='open'&&t.stage!==2||state.filter==='free'&&!t.owner.trim()||state.filter==='due'&&late)
        if(findTask&&!findTask.matches(r.item+' '+t.owner))card.hidden=true
        if(!card.hidden){count++;visibleCount++}
      }
      lane.querySelector('h3').textContent=names[[...lane.parentElement.children].indexOf(lane)]+' · '+count
      if(!lane.querySelector('p.emptyLane'))lane.insertAdjacentHTML('beforeend','<p class="emptyLane">No tasks here</p>')
      lane.querySelector('.emptyLane').hidden=!!count
    }
    findTask?.count(visibleCount)
  }
  get('.filter').value=state.filter
  get('.filter').onchange=e=>{state.filter=e.target.value;applyFilter()}
  root.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{state.venue=venues[b.dataset.place][0];again()})
  root.querySelectorAll('[data-taskrow]').forEach(card=>{
    const row=rises[card.dataset.taskrow],name=card.querySelector('input'),status=card.querySelector('select')
    if(row.posted)card.insertAdjacentHTML('beforeend','<p>Posted credit '+cash(row.posted/100)+'</p>')
    card.insertAdjacentHTML('beforeend',`<label>Due date<input type="date" value="${deadlines.get(row.id)||''}"></label>`)
    card.querySelector('[type=date]').onchange=e=>{deadlines.set(row.id,e.target.value);applyFilter()}
    name.onchange=()=>{if(state.filter!=='free')applyFilter()}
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
}
