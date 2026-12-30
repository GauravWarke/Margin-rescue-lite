import {impact,recipe,evidenceCSV} from './impact.js'
import {money,unitMoney} from './core.js'
import {analyse,clean} from './monitor.js'

export function downloadNote(file,lines){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}))
 link.download=file
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
const dollars=c=>c==null?'—':money(c/100)
const pack=p=>p?p.count+' × '+p.size+' '+p.unit:'—'
const name=p=>[p.item,p.grade].filter(Boolean).join(' · ')
function node(tag,text,cls){
 const n=document.createElement(tag)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 return n
}
function button(label,action){
 const b=node('button',label,'btn ghost')
 b.type='button'
 b.onclick=action
 return b
}
function field(box,label,type='text'){
 const wrap=node('label',label),input=node(type==='select'?'select':'input')
 if(type!=='select')input.type=type
 wrap.append(input)
 box.append(wrap)
 return input
}
function calculator(lines){
 const box=node('details',null,'portion')
 box.append(node('summary','How does this affect one serving?'),node('p','Use the same GST basis throughout. Enter all remaining variable costs per serving, including packaging. Margin is before overheads.'))
 const grid=node('div',null,'impactFields'),out=node('output')
 const pick=field(grid,'Ingredient','select')
 lines.forEach((x,i)=>pick.add(new Option([name(x.m.b),x.vendor,x.ref,x.date].filter(Boolean).join(' · '),i)))
 const dose=field(grid,'Amount'),other=field(grid,'Other costs (A$)'),price=field(grid,'Selling price (A$)'),cups=field(grid,'Servings per week'),target=field(grid,'Target margin (%)')
 for(const f of [dose,other,price,cups,target])f.inputMode='decimal'
 function draw(){
  const m=lines[+pick.value].m
  const unit={mass:'g',volume:'mL',count:'items'}[m.dimension]
  dose.parentNode.firstChild.data='Per serving ('+unit+')'
  const number=x=>/^\d{1,7}(\.\d{1,6})?$/.test(x.value)?Number(x.value):NaN
  const [q,o,p,c,t]=[dose,other,price,cups,target].map(number)
  if(!(q>0)||unit==='items'&&!Number.isInteger(q)){
   out.textContent=unit==='g'?'Weigh the ingredient in grams. For a double espresso, try 18 g and adjust to your basket.':'Enter your measured quantity per serving.'
   return
  }
  const r=recipe(m,q,o,p,c,t)
  const parts=['Ingredient cost '+(r.old*100).toFixed(2)+'¢ → '+(r.cost*100).toFixed(2)+'¢ per serving ('+(r.change>0?'+':'')+(r.change*100).toFixed(2)+'¢)']
  if(Number.isInteger(c)&&c>0)parts.push(money(r.weekly)+' change per week · '+money(r.weekly*52)+' over 52 weeks at this volume')
  else if(cups.value)parts.push('Enter a positive whole number of servings.')
  if(o>=0&&p>0){
   parts.push('Total cost '+money(r.total)+' · Margin '+r.prior.toFixed(1)+'% → '+r.margin.toFixed(1)+'%')
   if(r.margin<r.prior)parts.push('Margin fell by '+(r.prior-r.margin).toFixed(2)+' percentage points. Review your selling price and portion size.')
   if(t>=0&&t<100)parts.push('Target price '+money(r.target)+(r.target>p?' · Review a '+money(r.target-p)+' increase':' · Current price meets target'))
   else if(target.value)parts.push('Enter a target from 0 to below 100%.')
  }else parts.push('Add other costs and selling price to see margin. Enter 0 if no other costs apply.')
  out.textContent=parts.join('\n')
 }
 pick.onchange=()=>{for(const x of [dose,other,price,cups,target])x.value='';draw()}
 grid.oninput=draw
 box.append(grid,out)
 draw()
 return box
}

function printEvidence(title,rows){
 const paper=node('article',null,'impactPrint')
 paper.append(node('h1','Margin Rescue Lite · Purchase impact'),node('p',title))
 for(const row of rows.slice(1)){
  const block=node('section')
  block.append(node('h2',row[1]))
  row.forEach((v,i)=>{if(v!=null&&v!=='')block.append(node('div',rows[0][i]+' · '+v))})
  paper.append(block)
 }
 document.body.append(paper)
 try{window.print()}finally{paper.remove()}
}

function display(root,data,title,action,download){
 const {lines,rises,falls,weekly,forecasts,covered,top}=impact(data)
 root.replaceChildren(node('p',title,'impactCaption'))
 if(!lines.length){root.append(node('p','No purchases in this period. Choose another date range.'));return}
 const tiles=node('div',null,'impactTiles')
 function tile(label,value,detail){
  const box=node('div')
  box.append(node('span',label),node('strong',value),node('small',detail))
  tiles.append(box)
 }
 tile('Extra cost on purchases',covered?dollars(rises):'—',covered+' of '+lines.length+' lines counted · '+(covered?dollars(falls)+' in decreases separately':'Check quantities and matches'))
 tile('Weekly forecast',forecasts?money(weekly):'—',forecasts?forecasts+' latest usage entries · increases only':'Add weekly use to estimate')
 tile('52-week forecast',forecasts?money(weekly*52):'—','Assumes unchanged weekly usage')
 root.append(tiles)
 if(top)root.append(node('p','Largest increase · '+top[0]+' · '+dollars(top[1])))
 root.append(node('p','Each purchase uses its own previous price at the quantity bought. Freight and bill-level discounts are excluded. These figures do not establish an overcharge.'))
 const rows=[['Report','Product','Supplier','Venue','GST','Previous reference','Previous date','Previous row','Previous pack','Previous pack AUD','New reference','New date','New row','New pack','New pack AUD','Packs bought','Rate unit','Old rate AUD','New rate AUD','Change AUD on purchase','Weekly usage','Weekly forecast change AUD','52-week change AUD','Status','Next step','Source','Code','Previous name','Usage source','Edit history']]
 const list=node('div',null,'impactList')
 for(const x of lines){
  const {m,reason,cents,estimate}=x,b=m.b,a=m.a
  let tip=reason||action(m)
  if(reason==='First purchase')tip='Record the next comparable purchase to measure a change.'
  if(reason==='Enter packs bought')tip='Check the number of packs on the invoice. '+action(m)
  if(reason==='Review match'||reason==='Unmatched product')tip='Check the product code, grade and pack details before including this item.'
  if(x.over>0&&!reason)tip='Check the agreed rate and request a correction if applicable.'
  if(!reason&&m.direction==='up')tip+=' Check delivered supplier prices and weigh actual portions before changing menu prices.'
  const item=node('details'),summary=node('summary')
  summary.append(node('span',[name(b),x.vendor,x.date].filter(Boolean).join(' · ')),node('b',cents==null?reason:(cents>0?'+':'')+dollars(cents)))
  item.append(summary,node('p',[x.vendor,x.ref,x.date,x.source,x.edited?'Edited':''].filter(Boolean).join(' · ')))
  if(a)item.append(node('p','Previous · '+[x.priorRef,x.prior,'row '+a.row,name(a),pack(a),unitMoney(a.price)].filter(Boolean).join(' · ')))
  item.append(node('p','Current · row '+b.row+' · '+pack(b)+' · '+unitMoney(b.price)+' per pack'))
  if(cents!=null)item.append(node('p',b.ordered+' packs × ('+unitMoney(b.price)+' − '+unitMoney(a.price*m.baseQtyB/m.baseQtyA)+' at the old rate) ≈ '+dollars(cents)+' · Calculated before rounding'))
  if(estimate!=null)item.append(node('p',x.usage+' '+m.displayUnit+' per week · '+money(estimate)+' change · '+(x.usageSource||'Saved usage')))
  item.append(node('p',tip))
  if(!reason&&m.direction==='up'){
   const supplier=node('a','Compare suppliers →')
   supplier.href='#quotes'
   item.append(supplier)
  }
  list.append(item)
  rows.push([title,name(b),x.vendor,x.venue,x.tax,x.priorRef,x.prior,a?.row,pack(a),a?.price,x.ref,x.date,b.row,pack(b),b.price,b.ordered,m.displayUnit,a?m.unitA:null,m.unitB,cents==null?null:cents/100,x.usage,estimate,estimate==null?null:estimate*52,reason||'Confirmed',tip,x.source,b.sku,a?.item,x.usageSource,x.edited])
 }
 const valid=lines.filter(x=>x.valid)
 if(valid.length)root.append(calculator(valid))
 const more=node('details')
 more.append(node('summary','Review all '+lines.length+' lines and calculations'),list)
 if(lines.length<=5)more.open=true
 root.append(more)
 const tools=node('div',null,'cta')
 tools.append(button('Export evidence CSV',()=>download('purchase-impact.csv',evidenceCSV(rows))),button('Print or save PDF',()=>printEvidence(root.querySelector('.impactCaption').textContent+' · '+tiles.innerText,rows)))
 root.append(tools)
}

export function showReport(root,data,title,action,download){
 try{display(root,data,title,action,download)}catch(e){root.replaceChildren(node('p','Report unavailable. '+e.message))}
}

export function overview(root,records,action,download){
 root.replaceChildren(node('h3','Purchase impact'))
 const real=records.filter(r=>!r.sample)
 if(!real.length){
  const a=node('a','Enter one purchase →')
  a.href='#purchase'
  root.append(node('p','Save a purchase to set your starting price. A second comparable bill shows the change.'),a)
  return
 }
 const controls=node('div',null,'impactFields')
 const scope=field(controls,'Venue and GST','select'),period=field(controls,'Purchase dates','select')
 const group=r=>JSON.stringify([clean(r.venue),r.tax])
 const groups=new Map(real.map(r=>[group(r),r.venue+' · '+({ex:'Excluding GST',inc:'Including GST',free:'GST free'})[r.tax]]))
 for(const [id,label] of groups)scope.add(new Option(label,id))
 for(const days of ['All dates','7','30','90','Custom'])period.add(new Option(+days?'Last '+days+' days':days,days))
 const start=field(controls,'From','date'),end=field(controls,'To','date'),body=node('div')
 root.append(controls,body)
 function update(){
  const custom=period.value==='Custom'
  start.parentNode.hidden=end.parentNode.hidden=!custom
  let from='',to=''
  if(custom){
   from=start.value;to=end.value
   if(!from||!to||from>to){body.textContent='Choose a valid start and end date.';return}
  }else if(+period.value){
   const today=new Date(),d=new Date(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))
   to=d.toISOString().slice(0,10)
   d.setUTCDate(d.getUTCDate()-Number(period.value)+1)
   from=d.toISOString().slice(0,10)
  }
  const data=analyse(real.filter(r=>group(r)===scope.value)).filter(f=>(!from||f.date>=from)&&(!to||f.date<=to)).map(f=>{
   const {r,l,m}=f
   return {over:f.over,m:l.a?m:{...m,a:null},date:r.date,prior:l.priorDate||l.a?.invoiceDate,priorRef:l.priorRef,track:f.track,ref:r.ref,venue:r.venue,vendor:r.vendor,tax:r.tax,source:r.source||'Saved comparison',usage:l.usage,usageSource:l.revisions?.length?'Edited':'Saved',edited:l.revisions?.length?JSON.stringify(l.revisions):'',reason:!l.a?'First purchase':f.status==='Rejected'?'Rejected':f.tags.includes('Prior invoice differs from history')?'Check earlier price':''}
  })
  showReport(body,data,groups.get(scope.value)+' · '+(from?from+' to '+to:'All saved dates')+' · AUD',action,download)
 }
 controls.onchange=update
 update()
}

export function renderBrief({followUps,venues,rises,basisName,estimate,cash,names,task,deadlines,work,escape,example,known,weeklyText,visualReview,page,get,scope,local,notes,reviewed,total,again,play,root,state}){
  const name=state.venue?venues.find(([key])=>key===state.venue)[1]:state.draftTitle||'Weekly review'
  const lines=rises.map(r=>[r.item,r.vendor,r.date,r.ref,basisName(r.tax),estimate(r)===null?'Check evidence and usage':cash(estimate(r))+'/week',names[task(r).stage],task(r).owner,deadlines.get(r.id),r.posted?'Posted credit '+cash(r.posted/100):''].filter(Boolean).join(' · '))
  work.innerHTML=`<header><div><small>Partners / Advisory</small><h2>The weekly brief.</h2></div><button class="export">Download brief ↓</button></header>
  <div class="casebook"><aside><label>Find a venue<input class="search" type="search" value="${escape(state.query)}"></label>${venues.map(([key,n],i)=>`<button data-client="${i}" aria-pressed="${key===state.venue}">${escape(n)}</button>`).join('')}<p>Local venues only. Client accounts are not connected.</p></aside>
  <article><small>${example?'EXAMPLE · ':''}CONFIDENTIAL · AUD</small><h2>${escape(name)}</h2><p>${rises.length?rises.length+' increases · '+known.length+' estimated · '+(known.length?weeklyText:'Usage needed'):''}</p>
  ${lines.map(l=>'<p class="line">'+escape(l)+'</p>').join('')||'<p>No supplier increases recorded.</p>'}
  <label>Advice and agreed next steps<textarea rows="4" maxlength="2000" placeholder="Record the follow-up for this venue"></textarea></label></article></div>`
  if(!state.preview&&rises.length)visualReview(work,page,example,'Weekly estimate coverage',[
    ['Rises',rises.length,rises.length+' price increases'],
    ['Estimated',known.length,known.length+' with weekly estimates'],
    ['Check',rises.length-known.length,(rises.length-known.length)+' need evidence or usage']
  ])
  const follow=followUps.get(scope)||{due:'',action:'',done:false,archive:[]}
  followUps.set(scope,follow)
  const diary=document.createElement('details')
  diary.className='reviewLog'
  diary.innerHTML='<summary></summary><label>Next action<input maxlength="200"></label><label>Follow up on<input type="date"></label><label><input type="checkbox"> Completed</label><p>Private working notes for this venue · this tab only · excluded from export</p><div></div>'
  get('.casebook').after(diary)
  const [action,due,done]=diary.querySelectorAll('input')
  action.value=follow.action;due.value=follow.due;done.checked=follow.done
  function updateDiary(){
    Object.assign(follow,{action:action.value,due:due.value,done:done.checked})
    const status=done.checked?'Completed':due.value?(due.value<new Date().toLocaleDateString('sv-SE')?'Overdue · ':'Due ')+due.value:'Set a follow-up'
    diary.querySelector('summary').textContent=status+' · '+follow.archive.length+' reviewed versions'
    diary.querySelector('div').replaceChildren(...follow.archive.map(entry=>{
      const item=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p')
      title.textContent=entry.title;body.textContent=entry.text;body.style.whiteSpace='pre-line';item.append(title,body);return item
    }))
  }
  diary.oninput=updateDiary;updateDiary()
  const reminder=document.createElement('button')
  reminder.textContent='Save private follow-up (.txt)'
  reminder.onclick=()=>downloadNote('private-follow-up.txt',[
    example?'EXAMPLE · Fictional data':'Private follow-up',name,
    'Action: '+(follow.action||'Unspecified'),'Due: '+(follow.due||'Unscheduled'),follow.done?'Completed':'Open'
  ])
  diary.append(reminder)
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
  if(!state.venue){
    side.innerHTML='<label>Brief title<input class="search" maxlength="80" placeholder="Business or review name"></label><p>Start with a title or load an example.</p>'
    get('.search').value=state.draftTitle
    get('.search').oninput=e=>{state.draftTitle=e.target.value;sheet.querySelector('h2').textContent=state.draftTitle||'Weekly review'}
  }
  if(!state.preview){
    side.insertAdjacentHTML('beforeend','<label>Prepared by<input class="firm" maxlength="72" placeholder="Adviser or firm"></label>')
    get('.firm').value=notes.get('firm:'+scope)||''
    get('.firm').oninput=e=>{notes.set('firm:'+scope,e.target.value);get('.credit').textContent=e.target.value}
  }
  sheet.insertAdjacentHTML('afterbegin','<strong class="credit"></strong>')
  get('.credit').textContent=notes.get('firm:'+scope)||''
  const editor=sheet.querySelector('label')
  if(!state.preview)side.append(editor)
  side.insertAdjacentHTML('afterbegin','<h3>Edit brief</h3>')
  if(!state.preview)sheet.insertAdjacentHTML('beforeend','<h3>Recommendations</h3><p class="written"></p>')
  get('.export').insertAdjacentHTML('beforebegin',`<button class="proof">${state.preview?'Edit brief':'Preview brief'}</button>`)
  get('.proof').onclick=()=>{state.preview=!state.preview;again();get('.proof').focus({preventScroll:true})
    play(get('.casebook article'),[{transform:'perspective(1250px) rotateY(-6deg) translateY(6px)',opacity:.55},{transform:'none',opacity:1}],300)}
  sheet.classList.toggle('proofing',state.preview)
  if(state.preview){
    get('.proof').insertAdjacentHTML('afterend','<button class="typeSize" aria-label="Larger reading text">Aa +</button>')
    const resize=()=>{
      sheet.classList.toggle('largePrint',state.largePrint)
      get('.typeSize').setAttribute('aria-pressed',state.largePrint)
      get('.typeSize').textContent=state.largePrint?'Aa −':'Aa +'
    }
    get('.typeSize').onclick=()=>{state.largePrint=!state.largePrint;resize()}
    resize()
  }
  if(state.preview){
    sheet.querySelector('label').hidden=true
    sheet.insertAdjacentHTML('beforeend','<h3>Advice and next steps</h3><p class="written"></p>')
    get('.written').textContent=notes.get(scope)||'No advice recorded.'
    get('.export').insertAdjacentHTML('beforebegin','<button class="print">Print / PDF</button>')
    get('.print').onclick=()=>{if(checkReview())window.print()}
    const approve=document.createElement('button')
    approve.textContent='Mark brief reviewed'
    approve.onclick=()=>{
      if(reviewed.get(scope)!==version()){
        follow.archive.unshift({title:new Date().toLocaleString()+' · '+sheet.querySelector('h2').textContent,text:sheet.innerText})
        updateDiary()
      }
      reviewed.set(scope,version());checkReview();approve.textContent='Reviewed'
    }
    get('.export').before(approve)
  }
  const search=get('.search'),note=get('textarea')
  note.value=notes.get(scope)||''
  if(!state.preview)get('.written').textContent=note.value||'Add a recommendation in the editor.'
  note.oninput=()=>{notes.set(scope,note.value);get('.written').textContent=note.value||'Add a recommendation in the editor.'}
  const buttons=root.querySelectorAll('[data-client]')
  buttons.forEach(b=>b.onclick=()=>{state.venue=venues[b.dataset.client][0];state.query='';state.preview=false;again();get('[data-client="'+b.dataset.client+'"]').focus({preventScroll:true});play(get('.casebook article'),[{transform:'translateY(14px) rotate(.7deg)',opacity:.4},{transform:'none',opacity:1}])})
  get('aside').insertAdjacentHTML('beforeend','<p class="miss" role="status" hidden>No venues match. Clear the search to see all venues.</p>')
  if(state.venue)search.oninput=()=>{state.query=search.value;buttons.forEach(b=>b.hidden=!clean(b.textContent).includes(clean(state.query)));get('.miss').hidden=[...buttons].some(b=>!b.hidden)}
  if(state.venue)search.oninput()
  checkReview()
  get('.export').onclick=()=>{
    if(!checkReview())return
    const content=[basis,get('.credit').textContent,example?'EXAMPLE · Fictional data':'Private venue review',sheet.querySelector('h2').textContent,'AUD · Weekly increases only · '+known.length+' of '+rises.length+' estimated',known.length?weeklyText:'No estimate',...lines,'Advice',note.value].join('\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}));a.download='venue-review.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}
