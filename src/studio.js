import {decisionPanel} from './decisions.js'
import {buildProSummary,priceLiftCents} from './pro-summary.js'
const money=n=>n==null?'—':(n<0?'−':'')+'A$'+Math.abs(n).toFixed(2)
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const taxes={ex:'Excluding GST',inc:'Including GST',free:'GST-free'}
const reasons={deliveryPending:'Review delivery',missingUsage:'Add weekly usage',missingComparator:'No earlier price',confirmHistory:'Confirm earlier purchase',baselineConflict:'Prices disagree',ambiguousLine:'Check duplicate line',ambiguousSequence:'Check order sequence',unprovenIdentity:'Confirm product equivalence',invalidDate:'Check dates',incompatibleUnits:'Check units',confirmUsage:'Confirm usage',unknownTax:'Check GST'}
export function proView(records,venue,example,local,weeks,tax,choices=new Map()){
   const summary=venue&&!example?buildProSummary(records,{venue,weeks,baselineByEvidence:choices}):null
   const available=Object.keys(taxes).filter(k=>summary?.sections[k].items.length)
   if(available.length&&!available.includes(tax))tax=available[0]
   const section=summary?.sections[tax]
   const items=example?local.map(r=>({...r,supplier:r.vendor,baseline:r.old,current:r.price,weekly:r.old==null||!(r.use>0)?null:(r.price-r.old)*r.use,usage:r.use})):section?.items||[]
   const ranked=[...items].sort((a,b)=>(b.weekly??-Infinity)-(a.weekly??-Infinity))
   const rises=ranked.filter(r=>r.weekly>0)
   const confirmed=items.filter(r=>r.weekly!==null)
   const gross=example?rises.reduce((s,r)=>s+r.weekly,0):section?.weekly.grossRises||0
   const falls=example?confirmed.reduce((n,r)=>n+Math.max(0,-r.weekly),0):section?.weekly.grossFalls||0
   return {tax,summary,available,items,ranked,rises,confirmed,gross,falls}
}
export function priorRates(r){
 return (r.lookback||[]).map(x=>'<p>First price in prior '+x.days+' days · '+esc(x.date)+' · '+esc(x.ref)+' · '+money(x.rate)+'/'+esc(r.unit)+'</p>').join('')
}
export function studio(){
 const choices=new Map(),drafts=new Map()
 let tax='ex',weeks=1
 return function render(work,records,venue,example,local,selector,rerender){
   const q=s=>work.querySelector(s)
   const view=proView(records,venue,example,local,weeks,tax,choices)
   tax=view.tax
   const {summary,available,items,ranked,rises,confirmed,gross,falls}=view
   const scope=JSON.stringify([example,venue,tax])
   const draft=drafts.get(scope)||{cost:null,units:'',selected:null}
   drafts.set(scope,draft)
   const id=r=>r.evidenceKey||r.id
   const active=rises.find(r=>id(r)===draft.selected)||rises[0]
   if(draft.item!==id(active||{})){draft.units='';draft.cost=null;draft.item=id(active||{})}
   const label=example?'Fictional example · GST unspecified':available.length?taxes[tax]:'No venue estimate'
   const again=()=>{const host=work.parentElement;rerender();work=host.querySelector(".work");q(".studio").classList.add("revisit")}
   const warning=summary?.excluded.unknownTax||0
   const net=confirmed.length?(gross-falls)*weeks:null
   work.innerHTML=`<div class="terminal studio">
   <div class="panorama total">
   <div class="forecastCopy"><small>${label} &nbsp; / &nbsp; AUD</small>
   <h2>${net===null?'Know your<br><em>costs.</em>':money(net)}</h2>
   <p>${net===null?'Load the example or enter a weekly cost below.':'Net cost change over '+weeks+(weeks===1?' week':' weeks')+' at unchanged usage'}</p>
   <div class="terms">${[1,4,13,52].map(w=>`<button data-term="${w}" aria-pressed="${weeks===w}">${w}w</button>`).join('')}</div></div>
   <div class="horizonDial">
   <svg viewBox="0 0 240 240" aria-hidden="true">
   <circle cx="120" cy="120" r="108" pathLength="52" stroke-dasharray=".13 .87" stroke-width="12"/>
   <circle cx="120" cy="120" r="91" stroke-width="1"/>
   <circle class="elapsed" cx="120" cy="120" r="91" pathLength="52" stroke-width="6" stroke-dasharray="${weeks} 52" transform="rotate(-90 120 120)"/>
   <text x="120" y="128">${weeks}</text><text x="120" y="155">WEEKS</text></svg>
   <label>Forecast period<input type="range" min="1" max="52" value="${weeks}" aria-label="Forecast period in weeks"></label></div></div>
   <div class="toolbar">${venue?selector:''}${available.length>1?'<label>GST basis<select class="tax">'+available.map(k=>'<option value="'+k+'" '+(tax===k?'selected':'')+'>'+taxes[k]+'</option>').join('')+'</select></label>':''}<span>${confirmed.length} of ${items.length} items estimated · ${items.length-confirmed.length} excluded${warning?' · '+warning+' excluded for unknown GST':''}</span></div>
   ${confirmed.length?`<dl>${[['Weekly increases',gross],['Weekly decreases',falls],['Net per week',gross-falls]].map(([title,n])=>'<div><dt>'+title+'</dt><dd>'+money(n)+'</dd><i style="width:'+Math.abs(n)/(Math.max(gross,falls)||1)*100+'%"></i></div>').join('')}</dl>`:''}
   <div class="decision"><section><small>02 / Evidence</small><h3>Supplier changes</h3>
   ${ranked.map((r,i)=>`<details><summary><span>${esc(r.item)}<small>${esc(r.supplier)}</small></span><b>${r.weekly==null?reasons[r.reason]||'Review':money(r.weekly)+'/wk'}</b></summary>
   <p>${esc(r.date)} · ${esc(r.ref)} · Per ${esc(r.unit)}</p>
   <p>Earlier invoice ${money(example?r.baseline:r.comparison)}${r.comparison!=null?' · '+esc(r.comparisonDate||'Date unavailable'):''} · Current ${money(r.current)}</p>
   ${r.history!=null?'<p>Saved history '+money(r.history)+' · '+esc(r.historyRef)+' · '+esc(r.historyDate)+'</p>':''}
   ${priorRates(r)}
   ${r.agreedCents!=null?'<p>Agreed rate '+money(r.agreedCents/100)+' per '+esc(r.unit)+' · '+esc(r.agreementRef)+'</p>':''}
   ${r.scenarios?'<p>At '+esc(r.scenarios.usage)+' '+esc(r.unit)+'/week, the weekly change is '+money(r.scenarios.comparison)+' against the earlier invoice or '+money(r.scenarios.history)+' against saved history. Excluded until you confirm.</p>':''}
   ${r.source&&r.history!=null?'<p>Using '+(r.source==='history'?'saved history':'the earlier invoice')+' as the baseline.</p>':''}
   ${r.weekly!=null?'<p>'+esc(r.usage)+' '+esc(r.unit)+'/week × unrounded rate change = '+money(r.weekly)+'/week</p>':''}
   ${r.invoiceCents!=null?'<p>Purchased volume difference '+money(r.invoiceCents/100)+'</p>':''}
   ${r.weekly>0?'<button data-model="'+i+'">Model this item →</button>':''}
   ${r.evidenceKey&&['confirmHistory','baselineConflict','confirmUsage','unprovenIdentity'].includes(r.reason)?`<form data-choice="${i}"><label>Earlier price<select name="source" required><option value="">Choose evidence</option>${r.comparison!=null?'<option value="comparison">Earlier invoice</option>':''}${r.history!=null?'<option value="history">Saved history</option>':''}</select></label><label>Weekly usage for history (${esc(r.unit)})<input name="usage" type="number" step="any" min="0.000001" max="1000000000"></label><label>Product equivalence evidence if identity changed<input name="reason" maxlength="160"></label><button>Confirm for this session</button></form>`:''}
   ${choices.has(r.evidenceKey)?'<button data-undo="'+i+'">Undo confirmation</button>':''}</details>`).join('')||'<p>Compare two purchases of the same product to see what changed.</p>'}
   <a href="#ledger">Open cost history ↗</a></section>
   <section class="price"><small>03 / Pricing</small><h3>Cover the increase</h3><p class="scenario"></p>
   <label>Extra cost per week (A$)<input class="manualCost" type="number" min=".01" step=".01" max="10000000" placeholder="e.g. 37.78"></label>
   <label>Sales per week<input class="units" type="number" min="1" max="1000000" step="1" placeholder="e.g. 500"></label>
   <output aria-live="polite"></output><p>Rounded up to a cent before fees or tax adjustments. Assumes steady sales.</p><button class="reset">Reset inputs</button></section></div></div>`
   const returnLine=()=>{
     const fresh=proView(records,venue,example,local,weeks,tax,choices).rises.find(r=>id(r)===id(active))
     if(!fresh||fresh.current!==active.current||fresh.baseline!==active.baseline||fresh.usage!==active.usage){again();q('.studio h3').scrollIntoView();return}
     const line=q('[data-model="'+ranked.indexOf(active)+'"]').closest('details')
     line.open=true
     line.querySelector('summary').focus()
     line.scrollIntoView({block:'center'})
   }
   const lab=decisionPanel(q('.studio'),active,label,returnLine)
   work.rescueHelp=()=>active?{
     explanation:label+' · '+active.item+' · '+active.ref+' dated '+active.date+'. '+active.usage+' '+active.unit+'/week × the unrounded change from '+money(active.baseline)+' to '+money(active.current)+' per '+active.unit+' = '+money(active.weekly)+'/week, or '+money(active.weekly*weeks)+' over '+weeks+' week(s). Fixed usage. Excludes delivery, fees and credits.',
     actions:[['Review invoice line',returnLine],['Compare options',()=>{lab.panel.open=true;lab.summary.focus()}],['Draft enquiry',()=>{lab.panel.open=lab.mail.open=true;lab.mail.querySelector('textarea').focus()}]]
   }:{explanation:'No confirmed increase is selected. Review the invoice match, earlier price and weekly use before estimating a change.',actions:[]}
   const cost=q('.manualCost'),units=q('.units')
   cost.value=draft.cost??(active?active.weekly.toFixed(2):'')
   units.value=draft.units
   function refresh(){
     const manual=draft.cost!==null
     const value=manual?(cost.validity.valid?cost.valueAsNumber:null):active?.weekly
     q('.scenario').textContent=manual?'Manual scenario · Separate from venue totals':active?'Selected · '+active.item+' · '+label:'Enter your own scenario'
     const lift=units.validity.valid&&value>0?priceLiftCents(value,units.valueAsNumber):null
     q('output').textContent=lift===null?'Enter both amounts to see the price adjustment.':'Add '+money(lift/100)+' per sale'
   }
   lab?.panel.addEventListener('toggle',()=>{
     const sales=lab.panel.querySelector('[name=sales]')
     if(lab.panel.open&&!sales.value&&draft.cost===null)sales.value=units.value
   })
   cost.oninput=()=>{draft.cost=cost.value;refresh()}
   units.oninput=()=>{draft.units=units.value;refresh()}
   refresh()
   q('.reset').onclick=()=>{drafts.delete(scope);again();q('.manualCost').focus()}
   if(q('.tax'))q('.tax').onchange=e=>{tax=e.target.value;again();q('.tax').focus()}
   const slider=q('.horizonDial input')
   function forecast(w){
     weeks=w
     slider.value=w
     q('.elapsed').setAttribute('stroke-dasharray',w+' 52')
     q('.horizonDial text').textContent=w
     q('.horizonDial text:last-child').textContent=w===1?'WEEK':'WEEKS'
     work.querySelectorAll('[data-term]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.term)===w))
     if(confirmed.length){
       q('.forecastCopy h2').textContent=money((gross-falls)*w)
       q('.forecastCopy p').textContent='Net cost change over '+w+(w===1?' week':' weeks')+' at unchanged usage'
     }
   }
   forecast(weeks)
   slider.oninput=()=>forecast(slider.valueAsNumber)
   work.querySelectorAll('[data-term]').forEach(b=>b.onclick=()=>forecast(Number(b.dataset.term)))
   work.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{
     draft.selected=id(ranked[b.dataset.model]);draft.cost=null;draft.units='';again();q('.units').focus()
   })
   work.querySelectorAll('[data-choice]').forEach(form=>form.onsubmit=e=>{
     e.preventDefault()
     const data=new FormData(form),source=data.get('source'),usage=Number(data.get('usage'))
     if(source==='history'&&!usage){form.elements.usage.required=true;form.reportValidity();return}
     choices.set(ranked[form.dataset.choice].evidenceKey,{confirmed:true,source,usage,equivalenceReason:data.get('reason')})
     again();qAllFocus(form.dataset.choice)
   })
   function qAllFocus(i){work.querySelectorAll('summary')[i]?.focus()}
   work.querySelectorAll('[data-choice] select').forEach(el=>el.onchange=()=>el.form.elements.usage.required=el.value==='history')
   work.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>{choices.delete(ranked[b.dataset.undo].evidenceKey);again()})
 }
}
