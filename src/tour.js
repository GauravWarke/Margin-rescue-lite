const stage=document.querySelector('section')
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
const show=(el,from)=>{if(motion)el.animate([{transform:from,opacity:.3},{transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)'})}
if(document.body.matches('.pro')){
 stage.innerHTML=`<small>01 / Espresso beans · Example</small><h2>A$34 per bag</h2><p>1 kg before · 900 g now</p><div class="graph" aria-hidden="true">${Array.from({length:26},(_,i)=>'<i style="--n:'+(i+1)+'"></i>').join('')}</div><p class="period">26 weeks at this usage <span></span></p><label>Weekly usage <b></b><input aria-label="Kilograms per week" type="range" min="1" max="25" value="10"></label><output></output><p>Extra per week at the same usage</p>`
 const slider=stage.querySelector('input')
 slider.oninput=()=>{
   const kg=slider.valueAsNumber
   stage.querySelector(".period span").textContent="A$"+((34/.9-34)*kg*26).toFixed(2)
   stage.querySelector('b').textContent=kg+' kg'
   stage.querySelector('output').textContent='A$'+((34/.9-34)*kg).toFixed(2)
   stage.style.setProperty('--scale',kg/25)
 }
 slider.oninput()
}else if(document.body.matches('.teams')){
 const tasks=['Check bean delivery','Confirm milk price','Review bread order']
 stage.innerHTML='<small>CARLTON / MORNING SHIFT · SAMPLE</small><h2>Handover <output></output></h2>'+tasks.map((label,i)=>'<label><input type="checkbox" '+(i===0?'checked':'')+'><span>'+label+'</span><small>'+['Mia','Sam','Alex'][i]+'</small></label>').join('')+'<p>Tick a review to update the shift.</p>'
 const count=()=>stage.querySelector('output').textContent=stage.querySelectorAll(':checked').length+' / 3'
 stage.onchange=e=>{count();show(e.target.parentElement,'translateX(-14px)')}
 count()
}else{
 stage.innerHTML='<article><small>FIELD NOTES &nbsp; / &nbsp; EXAMPLE</small><h2></h2><hr><p></p><strong></strong><p></p></article><button>Next page →</button>'
 const pages=[['Espresso beans','A$34 now buys 900 g instead of 1 kg.','+11.1%','Increase in price per kilogram.'],['Weekly impact','At 10 kg per week, the extra cost is','A$37.78','Based on the unrounded cost per gram.'],['Next steps','Ask the supplier to confirm the new pack size.','A$30.60','Price for 900 g at the original rate.']]
 let page=0
 const turn=()=>{
   const a=stage.querySelector('article')
   a.querySelectorAll('h2,p,strong').forEach((el,i)=>el.textContent=pages[page][i])
   stage.querySelector('button').textContent=(page===2?'Start over':'Next page')+'  ·  '+(page+1)+' / 3  →'
   show(a,'perspective(900px) rotateY(-22deg)')
   page=(page+1)%pages.length
 }
 stage.querySelector('button').onclick=turn
 turn()
}
if(motion)show(document.querySelector('.copy'),'translateY(20px)')
