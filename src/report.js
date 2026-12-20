import {impact,recipe,evidenceCSV} from './impact.js'
import {money,unitMoney} from './core.js'
import {analyse,clean} from './monitor.js'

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
