import {checkQuote} from './core.js'

// A what-if never updates purchase history or a posted credit.
function compareOffer(work,row,model,example,cash){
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
 const books=new Map(),choices=new Map(),drafts=new Map()
 let tax='ex',weeks=1
 return function render(work,records,venue,example,local,selector,rerender,visualReview){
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
   const label=example?'Fictional example · GST unspecified':available.length?taxes[tax]:'Cost forecast'
   const again=()=>{const host=work.parentElement;rerender();work=host.querySelector(".work");q(".studio").classList.add("revisit")}
   const warning=summary?.excluded.unknownTax||0
   const net=confirmed.length?(gross-falls)*weeks:null
   work.innerHTML=`<div class="terminal studio${!items.length?' firstForecast':''}">
   <div class="panorama total">
   <div class="forecastCopy"><small>${label} &nbsp; / &nbsp; AUD</small>
   <h2>${net===null?'Forecast your<br><em>costs.</em>':money(net)}</h2>
   <p>${net===null?'Load the example to see how supplier price changes add up over time.':'Net cost change over '+weeks+(weeks===1?' week':' weeks')+' at unchanged usage'}</p>
   <div class="terms">${[1,4,13,52].map(w=>`<button data-term="${w}" aria-pressed="${weeks===w}" aria-label="${w} ${w===1?'week':'weeks'}">${w}w</button>`).join('')}</div></div>
   <div class="horizonDial">
   <svg viewBox="0 0 240 240" aria-hidden="true">
   <circle cx="120" cy="120" r="108" pathLength="52" stroke-dasharray=".13 .87" stroke-width="12"/>
   <circle cx="120" cy="120" r="91" stroke-width="1"/>
   <circle class="elapsed" cx="120" cy="120" r="91" pathLength="52" stroke-width="6" stroke-dasharray="${weeks} 52" transform="rotate(-90 120 120)"/>
   <text x="120" y="128">${weeks}</text><text x="120" y="155">${weeks===1?'WEEK':'WEEKS'}</text></svg>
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
   if(!items.length){
     const price=q('.price')
     q('.decision').prepend(price)
     price.querySelector('small').textContent='01 / Manual pricing'
     if(!q('.toolbar select'))q('.toolbar').remove()
   }
   const returnLine=()=>{
     const fresh=proView(records,venue,example,local,weeks,tax,choices).rises.find(r=>id(r)===id(active))
     if(!fresh||fresh.current!==active.current||fresh.baseline!==active.baseline||fresh.usage!==active.usage){again();q('.studio h3').scrollIntoView();return}
     const line=q('[data-model="'+ranked.indexOf(active)+'"]').closest('details')
     line.open=true
     line.querySelector('summary').focus()
     line.scrollIntoView({block:'center'})
   }
   const key=JSON.stringify([scope,active?.item,active?.supplier,active?.ref,active?.date,active?.baseline,active?.current,active?.unit])
   if(active&&!books.has(key))books.set(key,[])
   const lab=decisionPanel(q('.studio'),active,label,returnLine,books.get(key))
   if(active&&visualReview)visualReview(work,'pro',example,'Unit cost · '+active.item,
     [['Before',active.baseline],['Now',active.current],['Rise',active.current-active.baseline]].map(([name,v])=>[name,v,money(v)+' / '+active.unit]))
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
     q('.scenario').textContent=manual?'Manual scenario · Separate from venue totals':active?'Selected · '+active.item+' · '+label:'Enter your weekly increase and sales to see how much to add per sale.'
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

export function renderForecast({records,venue,example,local,scope,models,get,work,rows,selector,escape,pct,estimate,cash,visualReview,page,again,root,finder,volumes,state}){
  const view=proView(records,venue,example,local,state.weeks,state.legacyTax)
  state.legacyTax=view.tax
  const rises=view.rises.map(r=>({...r,id:r.evidenceKey||r.id,old:r.baseline,price:r.current,use:r.usage,vendor:r.supplier}))
  const total=view.gross
  const active=rises.find(r=>r.id===state.chosen)||rises[0]
  const key=JSON.stringify([scope,state.legacyTax,active?.id])
  const model=models.get(key)||{cost:null}
  models.set(key,model)
  get('.fine').textContent='AUD · Unconfirmed changes stay out of the forecast. Open Studio to review them.'
  work.innerHTML=`<header><div><small>Pro / Supplier costs</small><h2>Cost forecast</h2></div>${rows.length?selector:''}</header>
  <div class="terminal">
  <article class="total"><div class="range" role="group" aria-label="Forecast period">${[1,4,13,52].map(n=>`<button aria-label="${n} week${n===1?'':'s'}" data-term="${n}" aria-pressed="${n===state.weeks}">${n}w</button>`).join('')}</div>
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
  if(active)compareOffer(work,active,model,example,cash)
  const cost=get('.manualCost'),units=get('.units')
  get('.total').insertAdjacentHTML('afterbegin',`<svg class="dial" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="71" fill="none" stroke="#ffda954d" stroke-dasharray="1 3.289" stroke-width="6"/><circle cx="80" cy="80" r="71" fill="none" stroke="#f6cf92" stroke-width="6" pathLength="52" stroke-dasharray="${state.weeks} 52" transform="rotate(-90 80 80)"/><circle cx="80" cy="80" r="60" fill="#100905aa" stroke="#f6cf9266"/><text x="80" y="84" font-size="38">${state.weeks}</text><text x="80" y="105" font-size="11">WEEK${state.weeks===1?'':'S'}</text></svg>`)
  if(view.available.length>1){
    get('.work header').insertAdjacentHTML('beforeend','<label>GST basis<select class="tax">'+view.available.map(k=>'<option value="'+k+'" '+(k===state.legacyTax?'selected':'')+'>'+({ex:'Excluding GST',inc:'Including GST',free:'GST-free'})[k]+'</option>').join('')+'</select></label>')
    get('.tax').onchange=e=>{state.legacyTax=e.target.value;again();get('.tax').focus()}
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
  get('.openStudio').onclick=()=>{state.reviewHere=true;again();get('.studio [data-term]').focus()}
  cost.value=model.cost??((active&&estimate(active)!=null)?estimate(active).toFixed(2):'')
  units.value=volumes.get(key)||''
  let plotted
  function update(){
    const manual=model.cost!==null
    const value=manual?(cost.value&&cost.validity.valid?cost.valueAsNumber:null):active?estimate(active):null
    const forecast=view.confirmed.length?view.gross-view.falls:null
    get('.itemScope').textContent=manual?'Manual scenario · Separate from venue totals':active?'Selected item · '+active.item:'Enter your weekly increase and sales volume.'
    get('.horizon').textContent='Net cost change / '+state.weeks+(state.weeks===1?' week':' weeks')
    get('.total').classList.toggle('awaiting',forecast===null)
    get('.total h2').textContent=forecast===null?(view.items.length?'Review your purchases to see the forecast':'See how supplier prices change your costs'):(forecast<0?'−':'')+cash(Math.abs(forecast*state.weeks))
    const basis=example?'Example · GST unspecified':({ex:'Excluding GST',inc:'Including GST',free:'GST-free'})[state.legacyTax]
    get('.basis').textContent=!view.items.length&&!view.summary?.excluded.unknownTax?basis+' · Load the example or compare two purchases.':basis+' · '+view.confirmed.length+' of '+view.items.length+' estimated · '+(view.items.length-view.confirmed.length+(view.summary?.excluded.unknownTax||0))+' excluded.'+(forecast===null?'':' Weekly rises '+cash(view.gross)+' · falls '+cash(view.falls)+' at constant usage.')
    const plot=get('.plot')
    plot.hidden=!(forecast>0)
    if(forecast>0&&plotted!==forecast){
      plotted=forecast
      const bars=Array.from({length:state.weeks},(_,i)=>'<i style="height:'+100*(i+1)/state.weeks+'%" title="Week '+(i+1)+' · '+cash(forecast*(i+1))+'"></i>').join('')
      plot.innerHTML=state.weeks===1?'<div class="annual">52 weeks at this rate <b>'+cash(forecast*52)+'</b></div>':'<div class="columns" aria-hidden="true">'+bars+'</div><div><span>Week 1 · '+cash(forecast)+'</span><span>Week '+state.weeks+'</span></div>'
    }
    root.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',!manual&&rises[b.dataset.pick]===active))
    get('.model output').textContent=!cost.value&&!cost.validity.badInput?'Your price adjustment per sale will appear here.':!(value>0)?'Enter a positive weekly cost.':units.valueAsNumber>0&&units.validity.valid?'Add '+cash(priceLiftCents(value,units.valueAsNumber)/100)+' per sale':'Enter how many sales you make per week.'
  }
  cost.oninput=()=>{model.cost=cost.value;update()}
  units.oninput=()=>{volumes.set(key,units.value);update()}
  get('.clearModel').onclick=()=>{model.cost=null;volumes.delete(key);again()}
  update()
  for(const b of root.querySelectorAll('[data-term]'))b.onclick=()=>{state.weeks=+b.dataset.term;again();get('[data-term="'+state.weeks+'"]').focus({preventScroll:true})}
  for(const b of root.querySelectorAll('[data-pick]')){
    const amount=estimate(rises[b.dataset.pick])
    if(amount!==null&&total>0)b.style.setProperty('--fraction',100*amount/total+'%')
  }
  root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{model.cost=null;state.chosen=rises[b.dataset.pick].id;again();get('.units').focus()})
}
