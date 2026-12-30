// Small orthographic renderer. Build faces only on interaction or a short entrance.
export function mount(host,page,motion,view=null){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=540
 canvas.setAttribute('aria-hidden','true')
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error()
 const label=document.createElement('label'),angle=document.createElement('input')
 angle.type='range';angle.min=-160;angle.max=160;angle.value=-12
 label.append('Rotate',angle)
 const note=document.createElement('output')
 const [title,parts]=view?[view.title,view.rows.map(([label,value,description],i)=>[label,[(i-1)*91,0,0],description])]:{
   pro:['Where did 100 g go?',[
     ['Previous',[-80,12,28],'At A$34 for 1 kg the original unit price was A$34/kg.'],
     ['Current',[80,8,28],'A$34 now buys 900 g. The price per kilogram rose 11.11%.'],
     ['Shortfall',[80,66,0],'The marked band is the missing 100 g. A 10% weight cut means you need 11.11% more bags for the same volume.']]],
   index:['From beans to cups',[
     ['Dose',[-92,15,0],'Weigh the dry coffee in the basket. The dose sets the number of full cups.'],
     ['Yield',[0,18,0],'Count complete servings from each pack. Leftover beans can carry over to the next bag.'],
     ['Cup',[92,7,0],'Use the full dose cost for each cup. Milk, labour and other ingredients are separate.']]],
   teams:['Shift handover',[0,1,2].map(i=>['Task '+(i+1),[(i-1)*90,15,7],''])],
   partners:['Supplier review',[
     ['Evidence',[-91,6,4],'Compare both invoice lines. The invoice total stayed the same but the pack weight fell.'],
     ['Impact',[0,9,4],'The extra weekly cost is a projection at constant usage. It is not a credit owed.'],
     ['Request',[91,9,4],'A$34 × 0.9 = A$30.60. Ask whether the supplier can offer this rate. No request has been sent.']]],
   coffee:['Price and taste',[
     ['Café A',[-83,7,32],'Compare the same drink and size including surcharges.'],
     ['Café B',[83,7,32],'Taste is your rating. A blank rating means you have not scored this cup.'],
     ['Difference',[0,-42,38],'The taller price marker indicates a higher price. The cups stay the same size.']]]
 }[page]
 const sheet=document.createElement('div')
 sheet.className='inkSheet'
 sheet.innerHTML='<div class="inkHead"><b>FIG. 0'+(['index','pro','teams','partners','coffee'].indexOf(page)+1)+'</b><strong>'+title+'</strong><button type="button" aria-pressed="false">Sheet</button></div><div class="inkStage"></div><div class="inkParts"></div><div class="inkRead"></div><div class="inkMove"><button type="button">Play</button><button type="button">Step</button><input type="range" min="0" max="299" value="0" aria-label="Scrub illustration"></div>'
 const one=s=>sheet.querySelector(s)
 const timeline=one('.inkMove input'),play=one('.inkMove button'),step=one('.inkMove button:last-of-type'),mode=one('.inkHead button')
 const keys=parts.map(([name],i)=>{
   const button=document.createElement('button')
   button.type='button';button.textContent=(i+1)+' '+name
   button.onclick=()=>seek(i*100)
   one('.inkParts').append(button)
   return button
 })
 mode.onclick=()=>{
   const on=sheet.classList.toggle('expanded')
   mode.setAttribute('aria-pressed',String(on))
   mode.textContent=on?'Figure':'Sheet'
   redraw()
 }
 one('.inkStage').append(canvas)
 sheet.append(label,note)
 host.append(sheet)
 const {sin,cos,PI}=Math
 const q=s=>document.querySelector(s)
 let frame,theta=0,running=false,last=0,spin=0
 function render(degrees){
   const a=degrees*PI/180,b=page==='index'?.42:.20
   const faces=[]
   const current=Math.floor(theta/100)
   const part=parts[current]
   const labels=[]
   keys.forEach((key,i)=>key.setAttribute('aria-pressed',String(current===i)))
   timeline.value=Math.floor(theta)
   const task=!view&&page==='teams'?document.querySelectorAll('#shift label')[current]:null
   const explanation=task?Array.from(task.childNodes,n=>n.textContent.trim()).filter(Boolean).join(' · ')+' · '+(task.querySelector('input').checked?'Complete':'Open'):part[2]
   one('.inkRead').textContent=sheet.classList.contains('expanded')?explanation:''
   function project([x,y,z]){
     const depth=z*cos(a)-x*sin(a)
     return [540+2.3*(x*cos(a)+z*sin(a)),280+2.3*(depth*sin(b)-y*cos(b)),depth*cos(b)+y*sin(b)]
   }
   function face(verts,color,edge=15){
     const pts=verts.map(project)
     const [u,v,w]=pts
     const ax=v[0]-u[0],ay=v[1]-u[1],az=(v[2]-u[2])*2.3
     const bx=w[0]-u[0],by=w[1]-u[1],bz=(w[2]-u[2])*2.3
     const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
     const light=Math.abs((-.45*nx-.78*ny+.42*nz)/(Math.hypot(nx,ny,nz)||1))
     const tone=light<.27?.69:light<.69?.86:1
     const fill='rgb('+color.match(/../g).map(x=>Math.round(parseInt(x,16)*tone)).join(',')+')'
     faces.push({pts,fill,edge,z:pts.reduce((s,p)=>s+p[2],0)/pts.length})
   }
   function box(x,y,z,w,h,d,c){
     const p=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
     for(const side of ['0132','4576','0264','1375','0154','2376'])face([...side].map(i=>p[i]),c)
   }
   function lathe(profile,color,X=0,Y=0,Z=0,axis=false){
     const point=([r,y],t)=>axis?[X+r*cos(t),Y+r*sin(t),Z+y]:[X+r*cos(t),Y+y,Z+r*sin(t)]
     for(let j=1;j<profile.length;j++)for(let k=0;k<48;k++){
       const t=k*PI/24,u=(k+1)*PI/24,p=profile[j-1],r=profile[j]
       face([point(p,t),point(r,t),point(r,u),point(p,u)],color,10|(Math.cos(t+a)*Math.cos(u+a)<=0?1:0))
     }
   }
   const cream='eef1f5',copper='d39a63',ink='a4afbe'
   ctx.clearRect(0,0,1080,540)
   const red='df6450',sea='66bfae',paper='fffcf2',dark='65748b',bean='9b5b35'
   const tag=(x,y,z,str)=>labels.push([project([x,y,z]),str])
   const lift=j=>current===j?7:0
   // Shared drafting plinth with a front edge, scale ticks and metal feet.
   box(0,-66,0,291,9,100,ink)
   box(0,-60,0,292,4,101,cream)
   for(const x of [-116,116])box(x,-76,0,28,11,68,dark)
   for(let i=-12;i<=12;i++)box(i*11,-57,45,1,1,i%3?4:9,dark)
   if(view){
     const max=Math.max(...view.rows.map(row=>row[1]))||1
     view.rows.forEach(([,value],i)=>{
       const x=(i-1)*91,h=112*(value/max)
       box(x,-56,0,76,4,48,dark)
       const tint=i===current?view.accent:dark
       if(h>0&&page==='partners'){
         // Document stacks show the proportion of increases with evidence.
         const layers=Math.min(10,Math.ceil(h/9))
         for(let k=0;k<layers;k++){
           box(x,-54+(k+.5)*h/layers,0,67,h/layers,50,k===layers-1?tint:paper)
         }
       }else if(h>0){
         box(x,-54+h/2,0,66,h,40,tint)
         if(page==='pro'&&h>44){
           box(x,h-56,0,69,4,41,cream)
           box(x,-54+h/2,21,42,31,2,paper)
           for(const dx of [-8,0,8])box(x+dx,-54+h/2,23,4,12,2,bean)
         }
         if(page==='teams'&&h>30){
           for(let k=0;k<Math.min(3,Math.floor(h/25));k++){
             box(x,h-69-k*25,21,54,18,2,paper)
             box(x-18,h-69-k*25,23,6,6,2,tint)
             box(x+6,h-69-k*25,23,25,2,2,dark)
           }
         }
       }
       parts[i][1]=[x,h-54,21]
       tag(x,h-41,0,String(i+1))
     })
     if(note.textContent!==part[2])note.textContent=part[2]
   }else if(page==='teams'){
     const tasks=[...document.querySelectorAll('#shift label')]
     const open=tasks.filter(t=>!t.querySelector('input').checked).length
     const venue=q('.map [aria-pressed=true]')?.textContent.replace(/\d+ open.*/,'').trim()
     for(const [j,t] of tasks.entries()){
       const x=(j-1)*90,done=t.querySelector('input').checked,y=lift(j)
       const color=done?sea:copper
       box(x,-3+y,0,78,104,8,dark)
       box(x,-3+y,6,72,96,4,paper)
       box(x,44+y,10,32,11,5,ink)
       box(x,21+y,10,58,11,3,color)
       for(let k=0;k<3;k++){
         box(x-21,4-k*11+y,11,6,6,3,done?sea:ink)
         box(x+9,4-k*11+y,11,38-k*5,2,2,dark)
       }
       box(x,-37+y,10,60,11,3,color)
       tag(x,71+y,0,done?'Done':'Open')
     }
     note.textContent='Example · '+venue+' · '+open+' open. '+Array.from(task.childNodes,n=>n.textContent.trim()).filter(Boolean).join(' · ')+' · '+(task.querySelector('input').checked?'Complete':'Open')
   }else if(page==='pro'){
     for(let j=0;j<2;j++){
       const x=j?80:-80,h=j?108:120
       box(x,-58+h/2,0,100,h,54,j?copper:cream)
       box(x,h-59,0,102,4,56,dark)
       box(x,-52,0,100,6,56,ink)
       box(x,0,28,68,53,2,paper)
       for(let k=-1;k<=1;k++)box(x+k*15,5,30,8,18,2,bean)
       for(let k=-4;k<5;k++)box(x+6*k,-16,30,k%2?1:3,7,2,dark)
       for(let k=0;k<(j?9:10);k++)box(x-43,-51+k*12,28,8,2,2,dark)
       tag(x,-32,33,j?'900 g':'1 kg')
     }
     // Equal footprint, exact 120:108 height ratio. Lift the missing tenth.
     const gap=current===2?13:3
     box(80,56+gap,0,100,12,54,red)
     parts[2][1]=[80,56+gap,10]
     note.textContent='Example · A$34 per bag · '+q('.calc label b').textContent+' per week · '+q('.calc output').textContent+' extra per week.'
   }else if(page==='partners'){
     for(let j=0;j<3;j++){
       const x=(j-1)*91,y=lift(j)
       box(x,0+y,0,77,110,6,j===current?'904568':ink)
       box(x,1+y,5,72,104,3,paper)
       box(x,41+y,8,57,6,2,'80425c')
       if(j===0){
         for(let k=0;k<4;k++)box(x,28-k*9+y,8,55-k*3,2,1,ink)
         box(x,-15+y,8,56,10,2,red)
         box(x,-30+y,8,50,10,2,copper)
       }else if(j===1){
         for(let k=1;k<=4;k++)box(x-30+12*k,-34+k*8+y,8,9,k*16,2,k===4?'863858':ink)
       }else{
         box(x,0+y,9,60,38,3,cream)
         for(let k=0;k<13;k++)for(const dir of [-1,1])box(x+dir*k*2.3,k*1.4+y,12,3,2,2,dark)
         lathe([[7,12],[7,15],[1,15]],red,x,y,0,true)
       }
       tag(x,71+y,0,['900 g','+A$37.78','A$30.60'][j])
     }
     note.textContent=['Invoice · A$34 for 900 g, previously 1 kg.','Estimate · A$37.78 extra per week at 10 kg.','Negotiation target · A$30.60 per 900 g at the previous rate.'][current]
   }else if(page==='index'){
     const dose=q('#demoGrams')?.valueAsNumber
     const valid=Number.isFinite(dose)&&dose>0&&q('#demoGrams').validity.valid
     box(-93,-45,0,80,24,69,dark)
     lathe([[36,-33],[36,-28],[1,-28]],cream,-93)
     lathe([[21,-27],[32,7],[34,10],[31,12],[28,7]],ink,-93)
     lathe([[28,7],[1,7]],bean,-93)
     for(let k=0;k<12;k++)box(-93+17*cos(k),10,17*sin(k),5,4,5,copper)
     tag(-93,40,0,valid?dose+' g':'Dose')
     for(let j=0;j<2;j++){
       const x=j?18:-18,h=j?90:100
       box(x,-57+h/2,0,28,h,35,j?copper:cream)
       for(let k=0;k<(j?9:10);k++)box(x,-52+k*10,18,25,1,1,dark)
     }
     lathe([[1,-52],[39,-49],[41,-45],[1,-43]],paper,92)
     lathe([[17,-42],[28,-30],[34,7],[32,10],[29,9]],cream,92)
     lathe([[29,8],[1,8]],bean,92)
     for(let k=0;k<12;k++)box(124+12*cos(k*.3-1.65),-9+13*sin(k*.3-1.65),0,5,5,5,cream)
     tag(92,40,0,'1 cup')
     note.textContent=!valid?'Enter a valid dose in grams.':current===1?Math.floor(1000/dose)+' full cups per kg → '+Math.floor(900/dose)+' per 900 g, before waste.':current===0?'Example · '+dose+' g of dry beans per cup.':(q('#demoCost span')?.textContent||q('#demoCost').textContent)
   }else{
     const result=q('#coffeeResult'),rows=[...result.querySelectorAll('p')]
     const form=q('#coffeeForm')
     const prices=['priceA','priceB'].map(k=>Number(form.elements[k].value))
     const rated=rows.length===2&&prices.every(x=>x>0&&Number.isFinite(x))
     const flavor=q('#featured')?.textContent||''
     const tint=/matcha/i.test(flavor)?'97b961':/tea/i.test(flavor)?'e89327':/mocha/i.test(flavor)?'744122':'c68850'
     for(let j=0;j<2;j++){
       const x=j?83:-83
       lathe([[24,-56],[26,-51],[30,-7]],cream,x)
       lathe([[30,-7],[35,41],[1,41]],tint,x)
       for(let k=0;k<5;k++)box(x+18*cos(k*1.25),45,18*sin(k*1.25),14,9,13,paper)
       lathe([[2,35],[2,68]],dark,x+9,0,-10)
       tag(x,-24,32,rated?'A$'+prices[j].toFixed(2):'Café '+(j?'B':'A'))
       if(rated){
         const height=85*prices[j]/Math.max(...prices)
         box(j?13:-13,-57+height/2,0,20,height,21,prices[j]===Math.min(...prices)?sea:copper)
       }
     }
     note.textContent=rated?(current===2?result.querySelector('h3').textContent:rows[current].textContent):'Compare two cafés below to see the price markers and your ratings.'
   }
   if(!view&&page==='pro'&&current===2)note.textContent='100 g less per bag · 10% less weight · 11.11% more per kg.'
   for(const {pts,fill,edge} of faces.sort((a,b)=>a.z-b.z)){
     ctx.fillStyle=ctx.strokeStyle=fill;ctx.beginPath()
     for(const p of pts)ctx.lineTo(p[0],p[1])
     ctx.closePath();ctx.fill();ctx.stroke()
     ctx.strokeStyle='#161b26';ctx.lineWidth=2
     ctx.beginPath()
     pts.forEach((p,i)=>{if(edge&(1<<i)){ctx.moveTo(...p.slice(0,2));ctx.lineTo(...pts[(i+1)%4].slice(0,2))}})
     ctx.stroke();ctx.lineWidth=1
   }
 
   ctx.font='bold 31px Arial';ctx.textAlign='center'
   for(const [[x,y],str] of labels){
     const width=ctx.measureText(str).width+20
     ctx.fillStyle='#161b26';ctx.fillRect(x-width/2,y-23,width,43)
     ctx.fillStyle='white';ctx.fillText(str,x,y+9)
   }
   const pins=parts.map(([,pt],i)=>({i,p:project(pt)})).sort((a,b)=>a.p[1]-b.p[1])
   for(const [n,{i,p}] of pins.entries()){
     const x=p[0]<540?58:1022,y=66+n*202
     const active=i===current
     ctx.lineWidth=active?4:2;ctx.strokeStyle=active?'#a52c19':'#161b26'
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo((x+p[0])/2,y);ctx.lineTo(p[0],p[1]);ctx.stroke()
     ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(p[0],p[1],7,0,PI*2);ctx.fill()
     ctx.fillStyle=active?'#161b26':'white';ctx.beginPath();ctx.arc(x,y,37,0,PI*2);ctx.fill();ctx.stroke()
     ctx.fillStyle=active?'white':'#161b26';ctx.font='bold 42px Arial';ctx.textAlign='center';ctx.fillText(i+1,x,y+15)
   }
   ctx.lineWidth=1
 }
 function stop(){cancelAnimationFrame(frame);running=false;play.textContent='Play';last=0}
 function redraw(){
   if(!host.open||!host.getClientRects().length){stop();return}
   render(+angle.value+spin)
 }
 function seek(t){stop();theta=t;spin=0;redraw()}
 function tick(now){
   if(!running||document.hidden||!host.open||!motion()){stop();return}
   if(last&&now-last<40){frame=requestAnimationFrame(tick);return}
   theta+=last?Math.min(85,now-last)/30:0;last=now
   if(theta>=299){seek(299);return}
   spin=18*Math.sin(theta*PI/150)
   redraw()
   if(running)frame=requestAnimationFrame(tick)
 }
 play.onclick=()=>{
   if(running){stop();return}
   if(theta>=299)theta=0
   running=true;play.textContent='Pause';frame=requestAnimationFrame(tick)
 }
 step.onclick=()=>seek(((Math.floor(theta/100)+1)%3)*100)
 timeline.oninput=()=>seek(+timeline.value)
 angle.oninput=()=>seek(theta)
 let origin
 canvas.onpointerdown=e=>{stop();origin=[e.clientX,+angle.value];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
   if(!origin||!canvas.hasPointerCapture(e.pointerId))return
   angle.value=origin[1]+(e.clientX-origin[0])*.8
   seek(theta)
 }
 function preference(){play.hidden=!motion();if(play.hidden)stop()}
 preference()
 if(view){
   mode.hidden=true
   host.addEventListener('toggle',()=>{preference();redraw()})
   host.onfocusin=preference
   const observer=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop()})
   observer.observe(canvas)
   host.dispose=()=>{observer.disconnect();stop()}
   redraw()
   return
 }
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',preference)
 document.addEventListener('visibilitychange',stop)
 host.addEventListener('toggle',()=>{preference();redraw()})
 for(const e of ['input','click'])document.addEventListener(e,event=>{
   if(host.open&&!host.contains(event.target)&&event.target.closest('.map nav,#shift,#report,#demoGrams,#demoCups,.calc,#flavours,#coffeeNav'))requestAnimationFrame(redraw)
 })
 if(page==='coffee'){
   const changes=new MutationObserver(redraw)
   for(const target of [q('#featured'),q('#coffeeResult')])changes.observe(target,{childList:true})
 }
 if(page==='partners')new MutationObserver(()=>{
   const links=[...document.querySelectorAll('#report nav a')]
   const chapter=links.findIndex(l=>l.getAttribute('aria-current')==='page')
   if(chapter>=0)seek(chapter*100)
 }).observe(q('#report article h2'),{childList:true})
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop()}).observe(canvas)
 redraw()
}
