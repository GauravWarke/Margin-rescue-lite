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

export function renderHandover({rooms,extraVenues,shiftLog,example,analyse,records,rows,rises,manualTasks,scope,work,selector,venues,escape,task,names,pct,basisName,cash,estimate,get,root,filters,again,visualReview,page,play,finder,deadlines,tasks,state}){
  const checks=example?[]:analyse(records.filter(r=>!r.sample&&clean(r.venue)===state.venue)).filter(f=>f.receipt?.pending)
  const all=rows.filter(r=>r.old!==null&&r.price>r.old)
  rises.push(...manualTasks.filter(r=>r.scope===scope))
  work.innerHTML=`<header><div><small>Teams / Shift control</small><h2>Venue handover</h2></div>${selector}</header>
  <div class="places">${venues.map(([key,name],i)=>`<button data-place="${i}" aria-pressed="${key===state.venue}">${escape(name)} · ${all.filter(r=>clean(r.venue)===key&&task(r).stage!==2).length+manualTasks.filter(r=>r.scope===(example?'demo:':'local:')+key&&task(r).stage!==2).length} open</button>`).join('')}</div>
  <form class="newTask"><input required aria-label="New review" maxlength="90" placeholder="e.g. Check the coffee delivery"><button>+ Add review</button></form>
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
    collab.handover(shift.history[0])
    note.value='';lead.value='';refresh();note.focus()
  }
  refresh()
  const collab=crewPanel({rooms,extraVenues,work,scope,example,rises,task,deadlines,tasks,manualTasks,again,state,venues,shift,names,filters})
  get('.newTask').onsubmit=e=>{
    e.preventDefault()
    const item=get('.newTask input').value.trim()
    if(!item)return
    filters.delete('teams:'+scope);state.laneFocus=-1
    const row={item,scope,id:crypto.randomUUID()}
    manualTasks.push(row)
    collab.add(row)
    state.filter='all';again();get('.newTask input').focus()
  }
  get('header label').hidden=true
  const entry=get('.newTask')
  get('.places').after(entry)
  get('.places').hidden=venues.length===1
  if(venues.length>1)get('.places').insertAdjacentHTML('beforebegin','<small>VENUES</small>')
  const done=rises.filter(r=>task(r).stage===2).length
  get('.lanes').insertAdjacentHTML('beforebegin',`<div class="queue"><label>Show <select class="filter"><option value="all">All tasks</option><option value="open">Open only</option><option value="free">Unassigned</option><option value="due">Overdue</option></select></label><span>${done} / ${rises.length} reviewed</span><div class="flowTrack" aria-hidden="true">${names.map((_,i)=>'<i style="width:'+100*rises.filter(r=>task(r).stage===i).length/(rises.length||1)+'%"></i>').join('')}</div></div>`)
  if(rises.length)visualReview(work,page,example,'All reviews at this venue',names.map((label,i)=>{
    const count=rises.filter(row=>task(row).stage===i).length
    return [label,count,count+' of '+rises.length]
  }))
  const board=get('.lanes')
  if(!rises.length){
    get('.newTask').insertAdjacentHTML('beforebegin','<p class="firstReview">What should the next shift check?</p>')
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
    collab.card(card,row,name)
    card.querySelector('[type=date]').onchange=e=>{deadlines.set(row.id,e.target.value);collab.change(row,'Due date',e.target.value);applyFilter()}
    name.onchange=()=>{collab.change(row,'Reviewer',name.value);if(state.filter!=='free')applyFilter()}
    name.oninput=()=>tasks.set(row.id,{owner:name.value,stage:status.selectedIndex})
    status.onchange=()=>{
      const from=card.getBoundingClientRect()
      if(status.selectedIndex===2&&!collab.canFinish(row)){status.selectedIndex=task(row).stage;return}
      name.oninput();collab.change(row,'Status',names[status.selectedIndex]);again()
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

// A file carries one venue's reviews, never purchase rows or login credentials.
const roles=['Owner','Manager','Shift lead','Staff','Adviser']
const urgency=['Normal','High','Urgent']
const decisions=['No request','Pending','Approved','Rejected','Escalated']
const uuid=()=>crypto.randomUUID()
function checkBoard(data,scope){
 const valid=(s,n)=>typeof s==='string'&&s.length<=n
 const id=s=>valid(s,36)&&/^[a-f0-9-]{36}$/.test(s)
 const demand=value=>{if(!value)throw Error('Invalid team file. Nothing was changed.')}
 demand(data?.format==='mr-crew-1'&&data.scope===scope)
 for(const [rows,max] of [[data.members,200],[data.cards,500],[data.history,5000]])demand(Array.isArray(rows)&&rows.length<=max)
 const members=new Set(),cards=new Map(),events=new Set()
 for(const m of data.members){
   demand(valid(m.name,60)&&m.name.trim()&&!members.has(clean(m.name))&&roles.includes(m.role))
   members.add(clean(m.name))
 }
 for(const r of data.cards){
   demand(id(r.key)&&!cards.has(r.key)&&valid(r.item,512)&&r.item.trim()&&valid(r.owner,60)&&[0,1,2].includes(r.stage))
   demand(valid(r.due,10)&&(!r.due||(/^\d{4}-\d\d-\d\d$/.test(r.due)&&new Date(r.due).toISOString().slice(0,10)===r.due)))
   demand(urgency.includes(r.priority)&&decisions.includes(r.decision)&&valid(r.by,60)&&(!r.wait||id(r.wait))&&typeof r.wait==='string')
   cards.set(r.key,r)
 }
 for(const row of cards.values()){
   const seen=new Set([row.key])
   let parent=row.wait
   while(parent){
     demand(cards.has(parent)&&!seen.has(parent))
     seen.add(parent);parent=cards.get(parent).wait
   }
 }
 for(const event of data.history){
   demand(id(event.id)&&!events.has(event.id)&&valid(event.who,60)&&valid(event.text,1500)&&valid(event.at,30)&&Number.isFinite(Date.parse(event.at))&&(!event.key||id(event.key))&&typeof event.key==='string')
   events.add(event.id)
 }
 return data
}

function crewPanel({rooms,extraVenues,work,scope,example,rises,task,deadlines,tasks,manualTasks,again,state,venues,shift,names,filters}){
 const room=rooms.get(scope)||{members:[],actor:'',meta:new Map(),history:[],open:false}
 rooms.set(scope,room)
 const venue=venues.find(v=>v[0]===state.venue)?.[1]||'My workspace'
 const meta=row=>{
   if(!room.meta.has(row.id))room.meta.set(row.id,{key:example&&!row.scope?'00000000-0000-4000-8000-'+row.id.slice(4).padStart(12,'0'):uuid(),priority:'Normal',decision:'No request',by:'',wait:''})
   return room.meta.get(row.id)
 }
 const rows=()=>rises.map(r=>({...meta(r),item:r.item,owner:task(r).owner,stage:task(r).stage,due:deadlines.get(r.id)||''}))
 const snapshot=()=>({format:'mr-crew-1',scope,members:room.members,cards:rows(),history:room.history})
 const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n}
 function button(text,fn){
   const b=el('button',text);b.type='button';b.onclick=fn;return b
 }
 function field(host,title,control){
   const label=el('label',title);label.append(control);host.append(label);return control
 }
 function input(host,title,max=60){
   const i=el('input');i.maxLength=max;return field(host,title,i)
 }
 function choices(host,title,options,value){
   const select=el('select')
   for(const [k,v] of options)select.add(new Option(v,k))
   select.value=value
   return field(host,title,select)
 }
 const dock=el('details');dock.className='crew crewDock'
 const heading=el('summary'),info=el('p','This tab only. Names, roles and decisions are self-reported. Nobody is notified. Save a team file before refreshing.')
 const message=el('p');message.setAttribute('role','status')
 dock.append(heading,info);dock.open=room.open
 dock.ontoggle=()=>{room.open=dock.open}
 work.querySelector('.reviewLog').before(dock)
 const people=el('div');people.className='crewGrid';dock.append(people)
 const actor=choices(people,'Working as',[['','Choose a member'],...room.members.map(m=>[m.name,m.name+' · '+m.role])],room.actor)
 actor.onchange=()=>{room.actor=actor.value}
 const roster=el('datalist');roster.id='teamRoster'
 for(const m of room.members)roster.append(new Option(m.name))
 dock.append(roster)
 const member=input(people,'Member name')
 const role=choices(people,'Role at this venue',roles.map(v=>[v,v]),'Staff')
 const activity=el('details'),timeline=el('ol')
 activity.append(el('summary','Activity history'),timeline)
 function paint(){
   heading.textContent='Team & files · '+venue+' · '+room.members.length+' members'
   timeline.replaceChildren(...room.history.slice().reverse().map(e=>{
     const row=rises.find(r=>meta(r).key===e.key)
     return el('li',new Date(e.at).toLocaleString()+' · '+e.who+' · '+(row?row.item+' — ':'')+e.text)
   }))
 }
 function record(text,key=''){
   room.history.push({id:uuid(),at:new Date().toISOString(),who:room.actor||'Unidentified',text,key})
   paint()
 }
 function reload(){
   room.open=dock.open;state.filter='all';state.laneFocus=-1;filters.delete('teams:'+scope)
   again()
 }
 people.append(button('Add member',()=>{
   const name=member.value.trim()
   if(!name||room.members.some(m=>clean(m.name)===clean(name))){message.textContent='Enter a unique name.';member.focus();return}
   if(room.members.length>=200){message.textContent='Member limit reached.';return}
   room.members.push({name,role:role.value})
   if(!room.actor)room.actor=name
   record('Added '+name+' · '+role.value)
   reload()
 }))
 if(!example){
   const box=el('div');box.className='crewGrid'
   const place=input(box,'New venue')
   box.append(button('Open venue',()=>{
     const k=clean(place.value)
     if(!k){place.focus();return}
     extraVenues.set(k,place.value.trim());state.venue=k;reload()
   }))
   dock.append(box)
 }
 const file=el('input');file.type='file';file.accept='.json'
 const review=el('div')
 dock.append(el('p','Team files contain names, task titles, comments and handovers in plain text. Share privately. Original invoice files stay out.'))
 dock.append(button('Save team file',()=>{
   try{
     const data=JSON.stringify(checkBoard(snapshot(),scope))
     if(new Blob([data]).size>4000000)throw Error()
     downloadNote(example?'example-team.json':'team.json',[data])
     message.textContent='Download requested. Keep the file private.'
   }catch{message.textContent='Cannot export. Check task dependencies, dates and file limits (500 reviews, 5,000 events).'}
 }))
 field(dock,'Review a team file',file)
 dock.append(message,review,activity)
 paint()
 file.onchange=async()=>{
   const source=file.files[0];file.value='';review.replaceChildren();message.textContent=''
   if(!source)return
   try{
     if(source.size>4000000)throw Error()
     const data=JSON.parse(await source.text())
     if(data.scope!==scope){message.textContent='Different venue or example mode. Open the matching venue first.';return}
     checkBoard(data,scope)
     const before=JSON.stringify(snapshot())
     const merged=JSON.parse(before),conflicts=[]
     const combine=(group,key,describe)=>{
       const map=new Map(merged[group].map((m,i)=>[key(m),i]))
       for(const entry of data[group]){
         const i=map.get(key(entry))
         if(i===undefined){merged[group].push(entry);continue}
         const old=merged[group][i]
         if(JSON.stringify(old)===JSON.stringify(entry))continue
         if(group==='history'||group==='cards'&&old.item!==entry.item)throw Error()
         const block=el('div');block.className='crewConflict'
         block.append(el('p','Here · '+describe(old)),el('p','File · '+describe(entry)))
         const choice=choices(block,'Resolve difference',[['','Choose a version'],['here','Keep here'],['file','Use file']],'')
         conflicts.push(()=>{if(!choice.value)return false;merged[group][i]=choice.value==='file'?entry:old;return true})
         review.append(block)
       }
     }
     combine('members',m=>clean(m.name),m=>m.name+' · '+m.role)
     combine('cards',r=>r.key,r=>[r.item,r.owner||'Unassigned',r.due||'No date',names[r.stage],r.priority,r.decision,r.by,r.wait?'Wait for '+[...merged.cards,...data.cards].find(x=>x.key===r.wait)?.item:'No dependency'].filter(Boolean).join(' · '))
     combine('history',e=>e.id)
     message.textContent=venue+' · '+(merged.cards.length-rises.length)+' new reviews · '+(merged.members.length-room.members.length)+' new members · '+(merged.history.length-room.history.length)+' new events · '+conflicts.length+' differences'
     const inspect=el('details')
     inspect.append(el('summary','Inspect incoming records'),el('pre',JSON.stringify(data,null,2)))
     review.prepend(inspect)
     review.append(button('Apply reviewed changes',()=>{
       if(before!==JSON.stringify(snapshot())){message.textContent='Your board changed. Reopen the file first.';return}
       if(!conflicts.every(resolve=>resolve())){message.textContent='Choose a version for every difference.';return}
       try{checkBoard(merged,scope)}catch{message.textContent='Conflicting dependencies or file limit. Nothing applied.';return}
       for(const entry of merged.cards){
         let row=rises.find(r=>meta(r).key===entry.key)
         if(!row){row={id:uuid(),scope,item:entry.item};manualTasks.push(row)}
         const {key,priority,decision,by,wait,owner,stage,due}=entry
         room.meta.set(row.id,{key,priority,decision,by,wait})
         tasks.set(row.id,{owner,stage});deadlines.set(row.id,due)
       }
       room.members=merged.members;room.history=merged.history
       if(!room.members.some(m=>m.name===room.actor))room.actor=''
       shift.history=room.history.filter(e=>e.text.startsWith('Handover · ')).map(e=>e.text.slice(11)).reverse()
       reload()
       const next=document.querySelector('#teams .crewDock')
       if(next){next.querySelector('[role=status]').textContent='Team file applied.';next.querySelector('summary').focus()}
     }),button('Cancel',()=>{review.replaceChildren();message.textContent='Cancelled.'}))
   }catch{review.replaceChildren();message.textContent='Invalid or incompatible team file. No changes applied.'}
 }
 const hand=work.querySelector('.reviewLog:not(.crew)')
 const checklist=el('div');checklist.className='crew'
 hand.querySelector('button').before(checklist)
 const ticks=['Opening · check deliveries','Closing · review outstanding tasks'].map(text=>{
   const tick=el('input');tick.type='checkbox';field(checklist,text,tick);return tick
 })
 const ack=el('div');hand.append(ack)
 function showAck(){
   const latest=room.history.filter(e=>e.text.startsWith('Handover · ')).at(-1)
   ack.replaceChildren()
   if(!latest)return
   const read=room.history.find(e=>e.key===latest.id&&e.text==='Acknowledged handover')
   if(read)ack.append(el('p','Acknowledged by '+read.who+' · '+new Date(read.at).toLocaleString()))
   else ack.append(button('Acknowledge handover',()=>{
     if(!room.actor){dock.open=true;message.textContent='Choose who is acknowledging this handover.';actor.focus();return}
     record('Acknowledged handover',latest.id);showAck()
   }))
 }
 showAck()
 const blocks=r=>r.wait&&rows().find(x=>x.key===r.wait)?.stage!==2
 const redraw=(row)=>{
   const i=rises.indexOf(row),root=work.parentNode
   reload()
   const details=root.querySelector('[data-taskrow="'+i+'"] .crew')
   if(details){details.open=true;details.querySelector('summary').focus()}
 }
 return {
   add(row){record('Created review: '+row.item,meta(row).key)},
   handover(text){
     const full=text+' · Opening '+(ticks[0].checked?'checked':'unchecked')+' · Closing '+(ticks[1].checked?'checked':'unchecked')
     shift.history[0]=full;record('Handover · '+full)
     ticks.forEach(t=>t.checked=false);showAck()
   },
   canFinish(row){
     const r=meta(row)
     if(!blocks(r)&&['No request','Approved'].includes(r.decision))return true
     const host=work.querySelector('[data-taskrow="'+rises.indexOf(row)+'"] .crew')
     host.open=true;host.querySelector('[role=status]').textContent='Complete the prerequisite and resolve any approval first.'
     return false
   },
   change(row,label,value){
     const r=meta(row)
     record(label+' → '+(value||'Cleared'),r.key)
   },
   card(card,row,reviewer){
     const r=meta(row)
     reviewer.setAttribute('list',roster.id)
     const detail=el('details');detail.className='crew'
     const summary=el('summary'),status=el('p');status.setAttribute('role','status')
     detail.append(summary,status);card.append(detail)
     const priority=choices(detail,'Priority',urgency.map(v=>[v,v]),r.priority)
     const wait=choices(detail,'Wait for',[['','No prerequisite'],...rows().filter(x=>x.key!==r.key).map(x=>[x.key,x.item])],r.wait)
     const list=el('ol'),comment=input(detail,'Comment or reason',400)
     function display(){
       summary.textContent=r.priority+' · '+(r.decision==='No request'?'Discuss & approve':r.decision)+(blocks(r)?' · Blocked':'')
       card.classList.toggle('crewUrgent',r.priority==='Urgent'||r.decision==='Escalated')
       list.replaceChildren(...room.history.filter(e=>e.key===r.key).map(e=>el('li',e.who+' · '+new Date(e.at).toLocaleString()+' · '+e.text)))
     }
     priority.onchange=()=>{r.priority=priority.value;record('Priority → '+r.priority,r.key);display()}
     wait.onchange=()=>{
       const old=r.wait;r.wait=wait.value
       try{checkBoard(snapshot(),scope);if(task(row).stage===2&&blocks(r))throw Error()}
       catch{r.wait=wait.value=old;status.textContent='Choose a non-circular prerequisite. Reopen completed tasks first.';return}
       status.textContent='';record('Prerequisite → '+wait.selectedOptions[0].textContent,r.key);display()
     }
     function act(value){
       if(!room.actor){dock.open=true;message.textContent='Add or select a member first.';actor.focus();return}
       const note=comment.value.trim()
       if(['Comment','Rejected','Escalated'].includes(value)&&!note){status.textContent='Add a comment or reason.';comment.focus();return}
       if(value!=='Comment'){
         if(value==='Approved'&&room.actor===r.by){status.textContent='A different member should review this request.';return}
         if(value==='Approved'&&blocks(r)){status.textContent='Complete the prerequisite first.';return}
         r.decision=value;if(value!=='Escalated')r.by=room.actor
         if(task(row).stage===2)tasks.set(row.id,{...task(row),stage:1})
       }
       record(value+(note?' · '+note:''),r.key);comment.value=''
       if(value==='Comment'){status.textContent='Comment added.';display()}else redraw(row)
     }
     detail.append(button('Add comment',()=>act('Comment')))
     if(['Pending','Escalated'].includes(r.decision)){
       detail.append(button('Approve',()=>act('Approved')),button('Reject',()=>act('Rejected')))
       if(r.decision==='Pending')detail.append(button('Escalate',()=>act('Escalated')))
     }else detail.append(button('Request approval',()=>act('Pending')))
     detail.append(el('small','Recorded here only. No order is placed.'),list);display()
   }
 }
}
