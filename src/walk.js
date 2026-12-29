const q=s=>document.querySelector(s)
const page=q('#startGuide')?'index':location.pathname.split('/').pop().split('.')[0]||'index'
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.documentElement.matches('.still')&&!navigator.connection?.saveData
const guides={
 products:[['.tile[href="lite.html"]','Lite','Start here to compare invoices without an account.'],['.tile[href="pro.html"]','Pro','Estimate how changing pack sizes affect weekly costs.'],['.tile[href="teams.html"]','Teams','Try assigning work across example venues.'],['.tile[href="partners.html"]','Partners','Prepare a client brief from the evidence.'],['.tile[href="coffee-compare.html"]','Coffee Compare','This separate space is for personal spending.']],
 home:[['#btn-sample','Try the café example','See a sample invoice comparison before using your own figures.'],['.startOptions a','Check your costs','Choose one purchase, two invoices or manual entry.'],['#demoGrams','Check a coffee dose','Adjust the grams per cup to see how a smaller bag affects your costs.']],
 purchases:[['#purchases a[href="#purchase"]','One bill','Record a starting price for your next order.'],['#purchases a[href="#compare"]','Two bills','Compare the older invoice with the newer one.'],['#noBill','No file handy?','Enter the details from a receipt manually.']],
 compare:[['#file-a','Older invoice','Select the earlier CSV first.'],['#file-b','Newer invoice','Use the same GST basis and check the mapped columns.'],['#dl-template','Need the format?','Download the sample column headings.']],
 insights:[['#matches','Review changes','Filter the results and check the evidence behind each rise.'],['#results summary','Check the maths','Expand an item to see the price per unit and weekly usage.']],
 pro:[['.intro a','Compare equal weights','Follow a bag of coffee from the invoice to the counter.'],['.bags','Look at the weight','The price stayed at A$34. Each bag now contains 100 g less.'],['.calc input','Set weekly use','Move the slider to estimate the extra cost at constant usage.'],['.calc summary','Check one cup','Choose your dose to see the cost per serving.']],
 teams:[['.map nav','Choose a venue','Each example location has its own open tasks.'],['#shift label','Check the handover','Tick a task only when it is complete. The venue count updates immediately.']],
 partners:[['.cover a','Open the example','Follow a supplier change through a client brief.'],['#report nav','Pick a chapter','Switch between evidence, impact and advice.'],['#report button','Turn the page','Review each chapter before opening a client workspace.']],
 coffee:[['#flavours','Pick a drink','Choose the drink you order at both cafés.'],['#coffeeForm input','Match the order','Use the same drink and serving size. Include surcharges in both prices.'],['#coffeeNav','Explore personal tools','Budget, Rewards and Shortlist also work independently.']],
 budget:[['#budgetPrice','Price per cup','Include any extras in the amount you pay.'],['#cups','Weekly routine','Enter your usual number of drinks to see weekly spending.']],
 rewards:[['#rewardsPrice','What you pay','Use your regular drink price.'],['#soloPaid','Count the stamps','Enter the paid drinks required for one free drink.']],
 shortlist:[['#pickName','Save a favourite','Enter a café and the drink you want to remember.'],['#addPick button','Add to shortlist','Review the details before saving.']]
}
function steps(){
 const route=location.hash.slice(1)||'home'
 const visible=s=>[...document.querySelectorAll(s)].find(x=>x.getClientRects().length&&!x.closest('dialog'))
 const work=[['.suite .toggle','Choose your data','Switch between fictional venues and your own records.'],['.suite .venue','Select the venue','Check the venue before making a decision.'],['.suite [data-term]','Forecast period','Change the period without changing your weekly usage.'],['.suite .manualCost','Test a price','Manual scenarios stay separate from the venue forecast.'],['.suite .lanes button','Review work','Open a task to review its owner and progress.'],['.suite .casebook textarea','Prepare a brief','Check the client and add advice before sharing.']]
 const fallback=[['main h1,main h2,section h2','Start here','Review the current task and check whether the figures are examples.'],['main .actions a,section input:not([type=hidden]),section button','Your next step','Exit the tour to use this control. Your work stays unchanged.'],['header .open,header a[href="products.html"],#askGuide','Explore further','Use the product menu or Ask Rescue for help.']]
 const resolve=list=>list?.map(([s,...rest])=>[visible(s),...rest]).filter(x=>x[0])
 const list=resolve(page==='index'?(['teams','partners','pro'].includes(route)?work:guides[route]):page==='coffee'?guides[['budget','shortlist','rewards'].includes(route)?route:'coffee']:guides[page])
 return list?.length?list:resolve(fallback)
}
// Workspace palettes live on their sections. Dialogs are siblings, so copy
// only the active palette when a route or Studio variant changes.
function syncPalette(){
 const root=document.body
 const active=document.querySelector('.suite:not([hidden])')
 const palette=active&&getComputedStyle(active)
 for(const [name,token] of Object.entries({paper:'base',type:'text',key:'accent',on:'on'})){
   const value=palette?.getPropertyValue('--'+token).trim()
   if(value)root.style.setProperty('--tour-'+name,value)
   else root.style.removeProperty('--tour-'+name)
 }
}
if(page==='index'){
 const observer=new MutationObserver(syncPalette)
 for(const section of document.querySelectorAll('.suite'))observer.observe(section,{attributes:true,attributeFilter:['hidden'],childList:true})
 observer.observe(document.body,{attributes:true,attributeFilter:['data-screen']})
 syncPalette()
}
const panel=document.createElement('dialog')
panel.id='mrWalk'
panel.setAttribute('aria-labelledby','mrTitle')
panel.innerHTML='<div aria-live="polite"><small></small><h2 id="mrTitle"></h2><p></p></div><div class="mrControls"><button>Back</button><button>Skip</button><button>Next</button><button>Exit</button></div>'
document.body.append(panel)
const [back,skip,next,exit]=panel.querySelectorAll('button')
let list=[],i=0,spot,origin,returnY,caller
document.addEventListener('click',e=>{const trigger=e.target.closest('#newGuide,#askGuide,#askStart,.suite .help');if(trigger&&trigger.getClientRects().length)caller=trigger},true)
const progress=new Map()
const key=()=>page+location.hash
function position(){
 if(!panel.open||!spot)return
 const r=spot.getBoundingClientRect()
 panel.style.top=(r.top+r.height/2>innerHeight/2?10:Math.max(10,innerHeight-panel.offsetHeight-10))+'px'
}
function show(){
 spot?.classList.remove('mrSpot')
 spot=list[i][0]
 spot.classList.add('mrSpot')
 panel.querySelector('small').textContent='RESCUE   /   '+(i+1)+' of '+list.length
 panel.querySelector('h2').textContent=list[i][1]
 panel.querySelector('p').textContent=list[i][2]
 back.disabled=!i
 next.textContent=i===list.length-1?'Finish':'Next'
 skip.hidden=i===list.length-1
 progress.set(key(),i)
 const r=spot.getBoundingClientRect()
 const y=innerHeight-panel.offsetHeight>220?(innerHeight-panel.offsetHeight)/2+32:innerHeight*.3
 scrollTo({top:scrollY+r.top+Math.min(60,r.height/2)-y,behavior:'instant'})
 position()
 next.focus({preventScroll:true})
 panel.querySelector('div').getAnimations().forEach(a=>a.cancel())
 if(motion())panel.querySelector('div').animate([{opacity:.5,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:150})
}
function start(resume){
 list=steps()
 if(!list.length){launch.textContent='No tour for this screen';return}
 origin=document.activeElement.closest('dialog')?caller:document.activeElement
 q('#startGuide')?.close()
 returnY=scrollY
 i=resume?Math.min(progress.get(key())||0,list.length-1):0
 panel.showModal()
 show()
}
function finish(done){
 if(done)progress.delete(key())
 panel.close()
}
panel.onclose=()=>{
 spot?.classList.remove('mrSpot')
 if(location.href===activeURL){
   scrollTo({top:returnY,behavior:'instant'})
   origin?.focus({preventScroll:true})
 }
 refresh()
}
back.onclick=()=>{if(i){i--;show()}}
next.onclick=()=>{if(i+1===list.length)finish(true);else{i++;show()}}
skip.onclick=()=>finish(true)
exit.onclick=()=>finish(false)
let activeURL
const tools=document.createElement('div')
tools.className='mrTools'
tools.innerHTML='<button type="button" aria-haspopup="dialog">Take a quick tour</button><button type="button" hidden>Restart</button>'
const [launch,restart]=tools.children
function refresh(){
 const saved=progress.has(key())
 launch.textContent=saved?'Resume tour':page==='index'?'Guide me on this screen':'Take a quick tour'
 restart.hidden=!saved
}
launch.onclick=()=>{activeURL=location.href;start(true)}
restart.onclick=()=>{activeURL=location.href;start(false)}
function catalogueExample(){
 const lead=q('.lead')
 const captions={
   products:'Price targets from the café example',
   lite:'Invoice results for the sample café',
   rescue:'Asking the local guide about invoices',
   'coffee-compare':'Choosing a drink for two cafés'
 }
 if(!lead||!Object.hasOwn(captions,page)||lead.querySelector('figure'))return
 document.body.dataset.product=page
 const copy=document.createElement('div')
 copy.append(...lead.childNodes)
 const figure=document.createElement('figure')
 const img=new Image()
 img.src='screen-'+page+'.webp'
 img.alt=captions[page]
 const caption=document.createElement('figcaption')
 caption.textContent='Example · '+captions[page]
 figure.append(img,caption)
 lead.append(copy,figure)
 if(page==='products')q('header nav a').setAttribute('aria-current','page')
}
function init(){
 const home=q('#guideHeading')
 if(home)home.after(tools)
 else if(q('#coffeeNav'))q('#coffeeNav').after(tools)
 else (q('.intro')||q('.lead')||q('main'))?.append(tools)
 catalogueExample()
 refresh()
 const slot=q('#how .demoInputs,.demoInputs')||q('.film + #pack .bags')||q('#shift')||q('#report nav')||q('#coffeeForm')
 if(slot&&['index','coffee','pro','teams','partners'].includes(page)){
   const d=document.createElement('details')
   d.className='mrModel'
   d.innerHTML='<summary>'+({teams:'Check open tasks',pro:'Compare pack weights',partners:'Trace the supplier request',index:'See cups per bag',coffee:'Compare price and taste'})[page]+' · 3D</summary>'
   if(page==='teams')slot.before(d)
   else if(page==='pro')q('.calc').after(d)
   else if(page==='partners')slot.parentElement.before(d)
   else slot.before(d)
   d.ontoggle=async()=>{
     if(!d.open||d.dataset.loaded)return
     d.dataset.loaded='1'
     try{(await import('./models.js')).mount(d,page,motion)}
     catch{d.insertAdjacentText('beforeend','The 3D view is unavailable. All controls still work.')}
   }
 }
}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',init,{once:true});else if(q('main .intro')||!['pro','partners','teams'].includes(page))init();else addEventListener('DOMContentLoaded',init,{once:true})
addEventListener('hashchange',()=>{if(panel.open)panel.close();refresh()})
addEventListener('resize',position)
addEventListener('scroll',position,{passive:true})
document.addEventListener('pointerover',e=>{
 const tile=e.target.closest('.tile,.bags figure,#products button,#flavours button,#askGuide')
 if(!tile||tile.matches('.tile')||tile.contains(e.relatedTarget)||!motion()||e.pointerType!=='mouse')return
 tile.getAnimations().filter(x=>x.id==='mrHover').forEach(x=>x.cancel())
 tile.animate([{translate:'0 0'},{translate:'0 -4px'},{translate:'0 0'}],{id:'mrHover',duration:340})
})

if(page==='products'){
 for(const tile of document.querySelectorAll('.tile')){
   tile.onpointermove=e=>{
     if(e.pointerType!=='mouse'||!motion())return
     const b=tile.getBoundingClientRect()
     tile.style.transform='perspective(850px) rotateX('+((.5-(e.clientY-b.top)/b.height)*5)+'deg) rotateY('+(((e.clientX-b.left)/b.width-.5)*6)+'deg)'
   }
   tile.onpointerleave=()=>tile.style.removeProperty('transform')
 }
}
