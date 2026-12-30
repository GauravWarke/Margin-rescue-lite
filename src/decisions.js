import {downloadNote} from './report.js'
import {recipeCost,orderCheck,normaliseQuantity} from './core.js'
import {priceLiftCents} from './pro-summary.js'
const measure={kg:['mass','g',1000],L:['volume','mL',1000],each:['count','items',1]}
const money=x=>'A$'+x.toFixed(2)
const change=x=>(x<0?'−':x>0?'+':'')+money(Math.abs(x))
export function compareActions(item,v){
 const [dimension,,scale]=measure[item.unit]||[]
 if(!dimension||!(item.current>item.baseline&&item.baseline>0&&item.weekly>0))throw Error('Select a confirmed increase.')
 const row={unitA:item.baseline,unitB:item.current,dimension,displayUnit:item.unit,reliable:true,b:item.pack}
 if(!/^\d{1,2}(?:\.\d{1,3})?$/.test(v.fee)||+v.fee>=100||!v.waste||!/^\d{1,7}(?:\.\d\d?)?$/.test(v.sale)||+v.sales>1000000)throw Error('Check sale price, sales, waste and percentage fees.')
 const recipe=recipeCost([{row,qty:v.qty}],v.sale,v.other,v.sales,v.waste)
 if(!recipe||dimension==='count'&&!Number.isInteger(+v.qty))throw Error('Enter a positive portion and whole sales. Waste must be below 100%.')
 const net=1-v.fee/100, lift=priceLiftCents(recipe.weekly/net,+v.sales)
 if(lift==null||!Number.isSafeInteger(Math.round(recipe.after*100*v.sales)))throw Error('These amounts are too large to compare.')
 const usage=+v.qty*v.sales/scale/(1-v.waste/100)
 const contribution=(v.sale*net-recipe.after)*v.sales
 const result={usage,contribution,loss:recipe.weekly,lift,offset:lift/100*net*v.sales,cost:recipe.after,yield:scale*(1-v.waste/100)/v.qty}
 if(!v.verified)return result
 if(!/^\d{1,7}(?:\.\d{1,6})?$/.test(v.size))return {...result,error:'Check the quoted pack quantity.'}
 if(!item.pack||!normaliseQuantity(item.pack).ok)return {...result,error:'Current pack evidence unavailable.'}
 // Round the gross requirement up to six decimals without adding a pack at a floating-point boundary.
 const scaled=x=>{const [whole,frac='']=String(x).split('.');return BigInt(whole+frac.padEnd(6,'0'))}
 const numerator=scaled(v.qty)*BigInt(v.sales)*100000000n
 const denominator=BigInt(scale)*(100000000n-scaled(v.waste))
 const needed=Number((numerator+denominator-1n)/denominator)/1e6
 if(!Number.isFinite(needed)||needed>999999999)return {...result,error:'Check the weekly order size.'}
 const terms={confirmed:true,currentFee:v.delivery,currentMin:v.minimum,offerFee:v.shipping,offerMin:v.limit}
 const offer={price:v.price,count:'1',size:v.size,unit:measure[item.unit][1]==='items'?'each':measure[item.unit][1],usage:String(needed),verified:true}
 if(!/^\d{1,7}(?:\.\d\d?)?$/.test(offer.price))return {...result,error:'Enter the quoted pack price in dollars and cents.'}
 const order=orderCheck(row,offer,terms)
 return {...result,order,error:order.error}
}

export function decisionPanel(root,active,caption,back,book=[]){
 const panel=document.createElement('details')
 panel.className='actionLab'
 const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e}
 const summary=node('summary','Compare four options')
 panel.append(summary)
 root.append(panel)
 if(!active){panel.append(node('p','Choose a confirmed increase with weekly usage in Supplier changes.'));return}
 const [,unit]=measure[active.unit]
 const evidence=active.supplier+' · '+active.ref+' · '+active.date+' · '+caption
 panel.append(node('h3',active.item),node('p',evidence),node('p','Current '+money(active.current)+'/'+active.unit+' · Earlier '+money(active.baseline)+'/'+active.unit+'. This test uses one recipe. Your forecast stays unchanged.'))
 const form=document.createElement('form')
 form.innerHTML='<div class="assume"></div><details><summary>Compare a supplier quote</summary><p>Use one order per week. Enter zero only if no charge or minimum applies.</p><div class="assume"></div><label><input type="checkbox" name="verified"> I checked the same product, quality and tax basis.</label></details><button type="submit">Compare options</button> <button type="reset">Clear test</button>'
 const grids=form.querySelectorAll('.assume')
 function fields(grid,defs){
  for(const [name,label] of Object.entries(defs)){
   const wrap=node('label',label),input=document.createElement('input')
   input.name=name;input.inputMode=name==='sales'?'numeric':'decimal';input.maxLength=16
   input.required=grid===0;wrap.append(input);grids[grid].append(wrap)
  }
 }
 fields(0,{qty:'Per sale ('+unit+')',sales:'Sales per week',sale:'Selling price (A$)',other:'Other costs per sale (A$)',waste:'Ingredient waste (%)',fee:'Sales fees (%)'})
 fields(1,{size:'Quoted pack ('+unit+')',price:'Quoted price (A$)',delivery:'Current delivery (A$)',minimum:'Current minimum (A$)',shipping:'New delivery (A$)',limit:'New minimum (A$)'})
 const results=document.createElement('div')
 results.setAttribute('role','status')
 const shelf=document.createElement('div')
 function draw(){
   shelf.replaceChildren()
   if(!book.length)return
   shelf.append(node('h3','Scenario comparison · this tab only'),node('p','Weekly contribution after listed costs and sales fees, before overheads and delivery.'))
   const grid=node('div','');grid.className='routes'
   for(const entry of book){
     const {v,r}=entry,card=node('section','')
     const restore=node('button','Edit a copy'),remove=node('button','Remove')
     restore.onclick=()=>{
       form.reset()
       for(const field of form.elements)if(field.name&&field.type!=='checkbox')field.value=v[field.name]||''
       form.querySelector('details').open=!!r.order
       form.querySelector('input').focus()
     }
     remove.onclick=()=>{book.splice(book.indexOf(entry),1);draw();summary.focus()}
     const field=node('label','Actual weekly contribution (AUD)'),amount=document.createElement('input'),delta=node('p','')
     amount.value=entry.actual
     amount.maxLength=14
     amount.oninput=()=>{
       entry.actual=amount.value.trim()
       delta.textContent=!entry.actual?'':/^-?\d{1,10}(?:\.\d{1,2})?$/.test(entry.actual)?change(Number(entry.actual)-r.contribution)+' vs forecast':'Enter dollars with up to two decimal places.'
     }
     amount.oninput();field.append(amount)
     const ask=node('button','Request team approval')
     ask.onclick=()=>ask.dispatchEvent(new CustomEvent('requestReview',{bubbles:true,detail:
       active.item+' · '+entry.name+' · '+v.sales+' sales at '+money(Number(v.sale))+' · forecast '+money(r.contribution)+'/week'}))
     card.append(node('h4',entry.name),node('strong',money(r.contribution)+'/wk'),node('p',v.sales+' sales × '+money(Number(v.sale))+' · '+money(r.cost)+' cost per sale'),field,delta,restore,remove,ask)
     grid.append(card)
   }
   const save=node('button','Download scenarios (.txt)')
   save.onclick=()=>downloadNote('scenarios.txt',[active.item,evidence,
     'Estimates in AUD before overheads and delivery. No changes posted.',
     ...book.flatMap(({name,v,r,actual})=>['',name,
       v.qty+' '+unit+'/sale · '+v.sales+' sales/week · '+money(Number(v.sale))+'/sale',
       'Other costs '+money(Number(v.other))+'/sale · Waste '+v.waste+'% · Fees '+v.fee+'%',
       'Weekly contribution '+money(r.contribution),
       /^-?\d{1,10}(?:\.\d{1,2})?$/.test(actual)?'Actual '+money(Number(actual))+' · Difference '+change(Number(actual)-r.contribution):'Actual not recorded'])])
   shelf.append(grid,save)
 }
 draw()
 form.oninput=form.onreset=()=>results.replaceChildren()
 form.onsubmit=e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(form))
  results.replaceChildren()
  try{
   const r=compareActions(active,v),o=r.order
   const list=document.createElement('div');list.className='routes'
   const route=(title,value,detail)=>{
    const card=document.createElement('section')
    card.append(node('small',title),node('strong',value),node('p',detail));list.append(card)
   }
   results.append(node('p',r.usage.toFixed(3)+' '+active.unit+'/week for this recipe · '+r.yield.toFixed(2)+' portions/'+active.unit+' after waste · '+money(r.cost)+' cost per sale before fees.'))
   results.append(node('p','At current rates, '+money(r.contribution)+' per week remains after listed costs and sales fees, before overheads and delivery. Changes below use that same baseline.'))
   route('Absorb','No change',money(r.loss)+' less per week than at the earlier rate.')
   route('Renegotiate',change(r.loss)+'/wk','If the supplier restores '+money(active.baseline)+'/'+active.unit+' with unchanged terms.')
   route('Reprice','+'+money(r.lift/100)+'/sale','Charge '+money(Number(v.sale)+r.lift/100)+' for '+change(r.offset)+'/week after fees at steady sales.')
   if(!o||r.error)route('Switch','Quote needed',r.error||'Expand the supplier quote and verify terms.')
   else{
    const describe=p=>p.packs+' packs · '+money(p.total/100)+' delivered'+(p.gap?' · '+money(p.gap/100)+' short of minimum':'')
    route('Switch',o.difference===null?'Minimum unmet':change(-o.difference/100)+' cash/order','Current '+describe(o.current)+'. New '+describe(o.quote)+'. Whole packs include leftover stock. This is a cash comparison only.')
   }
   results.append(list,node('p','Estimates only. No credits or price changes have been recorded.'))
   if(!r.error){
     const keep=node('button','Keep scenario'),name=document.createElement('input')
     name.placeholder='Scenario name';name.maxLength=40;name.setAttribute('aria-label',name.placeholder)
     keep.onclick=()=>{
       if(book.length>=3){keep.textContent='Remove a scenario first';return}
       book.push({v,r,name:name.value.trim()||v.sales+' sales at '+money(Number(v.sale)),actual:''})
       draw();keep.remove();name.remove();shelf.querySelector('input:last-of-type')?.focus()
     }
     results.append(name,keep)
   }
  }catch(err){results.textContent=err.message}
 }
 const mail=document.createElement('details'),label=node('label','Edit your message · draft only'),text=document.createElement('textarea')
 text.rows=7
 text.value='Hello '+active.supplier+',\n\nCould you check '+active.item+' on invoice '+active.ref+' dated '+active.date+'? The rate changed from '+money(active.baseline)+' to '+money(active.current)+' per '+active.unit+'. Can you confirm the reason and whether the earlier rate is available?\n\nThank you.'
 label.append(text);mail.append(node('summary','Draft supplier enquiry'),label)
 const returnButton=node('button','Back to this invoice line')
 returnButton.onclick=back
 panel.append(form,results,shelf,mail,returnButton)
 return {panel,mail,summary,evidence}
}
