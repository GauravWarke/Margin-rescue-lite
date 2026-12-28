const main=document.querySelector('main')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function enter(el,transform){
 if(reduced.matches)return
 el.getAnimations().filter(a=>a.id==='tourEntry').forEach(a=>a.cancel())
 el.animate([{transform,opacity:.15},{transform:'none',opacity:1}],{id:'tourEntry',duration:document.body.matches('.teams')?200:document.body.matches('.partners')?340:280,easing:'cubic-bezier(.18,.72,.22,1)'})
}
const photo=(key,alt)=>'<img class="scene" fetchpriority="high" src="'+key+'-scene.webp" alt="'+alt+'">'
if(document.body.matches('.pro')){
 main.innerHTML=`<div class="film">${photo('pro','Roasted espresso bean suspended in copper light')}<div class="intro"><small>01 — Supplier pricing</small><h1>Same price.<br><em>Less coffee.</em></h1><p>See what a missing 100 grams costs your café.</p><a href="#pack">Follow the order ↓</a></div></div>
 <section id="pack"><div><small>02 — Delivery / Example</small><h2>Two bags.<br>Both A$34.</h2><p>The supplier changed the pack size. Compare the cost of the same weight.</p></div>
 <div class="bags">${['1 kg','900 g'].map((size,i)=>`<figure><div>ESPRESSO<b>${size}</b></div><figcaption>${i?'Now · A$37.78/kg':'Before · A$34/kg'}</figcaption></figure>`).join('')}</div></section>
 <section class="calc"><div><small>03 — Weekly impact / Example</small><h2>Extra cost<br>per week</h2><p>Based on the unrounded difference per kilogram.</p></div><div><output aria-live="polite"></output><label>Beans used per week <b></b><input aria-label="Kilograms per week" type="range" min="1" max="25" value="10"></label><p></p><details><summary>What does this mean per cup?</summary><label>Ground coffee per cup <select aria-label="Grams per cup"><option>9 g</option><option selected>18 g</option><option>20 g</option><option>22 g</option></select></label><strong aria-live="polite"></strong></details><a href="./#pro">Model my costs ↗</a></div></section>`
 const film=main.querySelector('.film')
 film.insertAdjacentHTML('afterbegin','<div class="embers" aria-hidden="true">'+Array.from({length:48},(_,i)=>'<i style="left:'+(42+i*37%58)+'%;top:'+i*31%98+'%;animation-delay:'+i%11*.09+'s"></i>').join('')+'</div>')
 main.querySelector('.calc output').insertAdjacentHTML('afterend','<div class="measure" aria-hidden="true"><i></i></div>')
 const slider=main.querySelector('input')
 slider.oninput=()=>{
   const kg=slider.valueAsNumber,extra=(34/.9-34)*kg
   main.querySelector('.measure i').style.width=kg*4+'%'
   main.querySelector('label b').textContent=kg+' kg'
   main.querySelector('output').textContent='A$'+extra.toFixed(2)
   main.querySelector('.calc div:last-child p').textContent='A$'+(extra*26).toFixed(2)+' over 26 weeks at this usage.'
 }
 slider.oninput()
 const dose=main.querySelector("select")
 dose.onchange=()=>{main.querySelector("details strong").textContent=((34/.9-34)*parseInt(dose.value)/10).toFixed(2)+" cents more per cup (AUD), beans only."}
 dose.onchange()
}else if(document.body.matches('.teams')){
 const venues=['Carlton','Richmond','Brunswick']
 const tasks=[['Check bean delivery','Confirm milk price','Review bread order'],['Check fruit invoice','Count takeaway cups','Confirm butter delivery'],['Review flour quote','Check syrup stock','Log damaged packs']]
 const checks=[[true,false,false],[true,true,false],[false,false,false]]
 main.innerHTML=`<div class="map">${photo('teams','Architectural model of a café at night')}<div class="intro"><small>Operations / Demo</small><h1>Shift <br>control<span>.</span></h1><p>Pick a venue to review the morning handover.</p></div><nav aria-label="Venues">${venues.map(v=>'<button>'+v+'</button>').join('')}</nav></div><section id="shift"></section>`
 const stage=main.querySelector('section'),buttons=[...main.querySelectorAll('button')]
 const map=main.querySelector('.map')
 function route(){
   const i=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')
   if(i<0||innerWidth<=800)return
   const r=map.getBoundingClientRect(),b=buttons[i].getBoundingClientRect()
   const x=r.width*.55,y=r.height*[.4,.53,.64][i],end=b.left-r.left,j=b.top-r.top+b.height/2
   map.querySelector('svg')?.remove()
   map.insertAdjacentHTML('beforeend',`<svg aria-hidden="true"><path pathLength="1" d="M${x} ${y} H${x+(end-x)*.45} L${x+(end-x)*.75} ${j} H${end}"/><circle cx="${x}" cy="${y}" r="6"/></svg>`)
 }
 new ResizeObserver(route).observe(map)
 function select(i){
   stage.innerHTML='<small>07:00 / '+venues[i]+' · Example</small><h2>Handover <output aria-live="polite"></output></h2>'+tasks[i].map((label,j)=>'<label><input type="checkbox" '+(checks[i][j]?'checked':'')+'><span>'+label+'</span><small>'+['Mia','Sam','Alex'][j]+'</small></label>').join('')
   const count=()=>{
     stage.querySelectorAll('label').forEach((el,j)=>el.classList.toggle('finished',checks[i][j]))
     stage.querySelector('output').textContent=checks[i].filter(Boolean).length+' / 3'
     buttons.forEach((b,k)=>{b.setAttribute('aria-pressed',k===i);b.innerHTML=venues[k]+' <span>'+checks[k].filter(x=>!x).length+' open</span>'})
   }
   stage.querySelectorAll('input').forEach((box,j)=>box.onchange=()=>{checks[i][j]=box.checked;count();enter(box.parentElement,'translateX(-12px)')})
   count();route()
   enter(stage,'translateY(18px)')
 }
 buttons.forEach((b,i)=>b.onclick=()=>{select(i);enter(main.querySelector('img'),'scale(1.035)');if(innerWidth<800)stage.scrollIntoView({block:'nearest'})})
 select(0)
}else{
 const pages=[['Espresso beans','A$34 now buys 900 g instead of 1 kg.','+11.1%','Increase in price per kilogram.'],['Weekly impact','At 10 kg per week, the extra cost is','A$37.78','Based on the unrounded cost per gram.'],['Next steps','Ask the supplier to confirm the new pack size.','A$30.60','Price for 900 g at the original rate.']]
 main.innerHTML=`<div class="cover">${photo('partners','Plum advisory folio on a sunlit stone desk')}<div class="intro"><small>Margin Rescue Partners &nbsp; / &nbsp; Vol. 01</small><h1>The weekly<br><em>brief.</em></h1><p>Turn a supplier price change into advice a client can act on.</p><a href="#report">Read the sample ↓</a></div></div>
 <section id="report"><nav aria-label="Report chapters"><small>Contents / Example</small>${pages.map(([title],i)=>'<a href="#report">0'+(i+1)+' &nbsp; '+title+'</a>').join('')}</nav><div><article aria-live="polite"><small></small><h2></h2><p></p><strong></strong><p></p></article><button></button></div></section>`
 const a=main.querySelector('article'),btn=main.querySelector('button'),links=[...main.querySelectorAll('nav a')]
 main.querySelector('.cover').insertAdjacentHTML('beforeend','<svg class="engraving" viewBox="0 0 300 150" aria-hidden="true">'+Array.from({length:18},(_,i)=>'<path d="M'+(i*6)+' 150 A'+(150-i*6)+' '+(150-i*6)+' 0 0 1 '+(300-i*6)+' 150" pathLength="1"/>').join('')+'</svg>')
 function turn(i){
   links.forEach((l,j)=>l.setAttribute('aria-current',i===j?'page':'false'))
   a.querySelector('small').textContent='Carlton Café   /   0'+(i+1)
   a.querySelectorAll('h2,p,strong').forEach((el,j)=>el.textContent=pages[i][j])
   btn.textContent=(i===2?'Start over':'Next page')+'  ·  '+(i+1)+' / 3  →'
   a.style.setProperty('--page',((i+1)*100/3)+'%')
   btn.onclick=()=>turn((i+1)%3)
   enter(a,'perspective(1100px) rotateY(-8deg)')
 }
 links.forEach((l,i)=>l.onclick=()=>turn(i))
 turn(0)
}
enter(main.querySelector('.intro'),document.body.matches('.pro')?'translateX(-28px)':document.body.matches('.teams')?'translateY(12px)':'perspective(1100px) rotateY(-12deg)')
