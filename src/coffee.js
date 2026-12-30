import { compareCafeCoffee, money } from './core.js';

function el(tag, props) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  return node;
}

const coffeeForm = document.getElementById('coffeeForm');
const byId = id => document.getElementById(id);
const saved = new Map();
const ratings = [];
let current = null;
let rewardPair = '';
if (coffeeForm) {
  const output = document.getElementById('coffeeResult');
  for (const group of coffeeForm.querySelectorAll('.taste')) {
    const input = group.querySelector('input');
    const stars = group.querySelector('.stars');
    const label = el('small', {text: 'Unrated'});
    function rate(score) {
      input.value = score || '';
      for (const star of stars.querySelectorAll('button')) {
        const value = Number(star.value);
        star.textContent = value <= score ? '★' : '☆';
        star.classList.toggle('filled', value <= score);
        star.setAttribute('aria-pressed', String(value === score));
      }
      label.textContent = score ? score + '/5' : 'Unrated';
    }
    for (let score = 1; score <= 5; score++) {
      const button = el('button', {type: 'button', value: String(score), text: '☆',
        'aria-label': score + ' out of 5', 'aria-pressed': 'false'});
      button.onclick = () => {
        rate(Number(input.value) === score ? 0 : score);
        refreshCoffee();
      };
      stars.append(button);
    }
    stars.append(label);
    ratings.push(rate);
    coffeeForm.addEventListener('reset', () => rate(0));
  }
  let comparing = false;
  function refreshCoffee() {
    current = null;
    byId('nextCoffee').hidden = true;
    byId('saveNote').textContent = '';
    output.replaceChildren();
    if (!comparing) return;
    const values = Object.fromEntries(new FormData(coffeeForm));
    values.nameA = values.nameA.trim() || 'First café';
    values.nameB = values.nameB.trim() || 'Second café';
    try {
      const weight=values.weight.trim()
      if(weight&&(!/^\d{1,3}$/.test(weight)||+weight>100))throw Error('Use a taste weight from 0 to 100.')
      const result=compareCafeCoffee(values)
      if(+weight&&result.cafes.some(c=>!c.score))throw Error('Rate both drinks to include taste.')
      current={...result,weight,extras:values.extras.trim()};
      byId('nextCoffee').hidden = false;
      const {drink, size, cafes, cheaper, difference} = current;
      const summary = cheaper === null ? 'Both cafés charge the same price.' :
        cafes[cheaper].name + ' costs ' + money(difference / 100) + ' less per drink.';
      output.replaceChildren(el('small', {text: drink + ' · ' + size}), el('h3', {text: summary}),
        ...cafes.map(cafe => el('p', {text: cafe.name + ' · ' + money(cafe.cents / 100) +
          (cafe.score === null ? ' · Unrated' : ' · Your rating ' + cafe.score + '/5')})));
      if(current.extras)output.append(el('p',{text:'Both prices include '+current.extras}))
      if(weight){
        const low=Math.min(...cafes.map(c=>c.cents))
        output.append(el('p',{text:'Score out of 100 = '+(100-weight)+' × lowest price ÷ café price + '+weight+' × taste ÷ 5.'}))
        for(const c of cafes)output.append(el('p',{text:c.name+' · '+((100-weight)*low/c.cents+weight*(c.score||0)/5).toFixed(1)+'/100'}))
      }
    } catch (error) {
      output.textContent = error.message;
    }
  }
  coffeeForm.addEventListener('input', refreshCoffee);
  coffeeForm.addEventListener('reset', () => {
    comparing = false;
    rewardPair = '';
    for (const id of ['cups', 'limit', 'visits', 'stampsA', 'stampsB']) byId(id).value = '';
    refreshCoffee();
  });
  coffeeForm.addEventListener('submit', event => {
    event.preventDefault();
    comparing = true;
    refreshCoffee();
    output.focus();
  });
}

const cash = cents => money(cents / 100);
function whole(id, allowZero = false) {
  const value = byId(id).value.trim();
  if (!/^\d{1,4}$/.test(value) || (!allowZero && Number(value) === 0)) return null;
  return Number(value);
}
function price(id){
 const raw=byId(id+'Price').value.trim()
 return /^\d{1,6}(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0
}
const solo=new Set()
function single(tool){return !current||solo.has(tool)}
function report(box,title,note){
 const result=el('div',{class:'verdict'})
 result.append(el('h3',{text:title}),el('p',{text:note}))
 box.replaceChildren(result)
}
byId('addPick').onsubmit=e=>{
 e.preventDefault()
 const name=byId('pickName').value.trim(),drink=byId('pickDrink').value.trim(),cents=price('shortlist')
 const status=byId('pickStatus')
 if(!name||!drink||!cents){status.textContent='Enter a café, drink and positive price with up to two decimals.';return}
 const item={drink,cafes:[{name,cents}]},key=JSON.stringify(item)
 if(saved.has(key)){status.textContent='Already on your shortlist.';return}
 saved.set(key,item)
 status.textContent='Added '+drink+' from '+name+'.'
 e.target.reset()
 renderSaved()
}
function showCosts(box, totals, details) {
  const gap = Math.abs(totals[0] - totals[1]);
  const best = current.cafes[totals[0] < totals[1] ? 0 : 1];
  const verdict=el('div',{class:'verdict'});
  box.replaceChildren(verdict);
  verdict.append(el('h3', {text: gap ? best.name + ' costs ' + cash(gap) + ' less' : 'Same total at both cafés'}));
  verdict.append(el('p', {text: box.id==='budgetOutput'?'Per week at your usual number of drinks':'Across all visits, including free drinks'}));
  current.cafes.forEach((cafe, index) => {
    const line = el('article', {});
    line.append(el('strong', {text:cafe.name}), el('div',{text:details[index]}),el('b',{text:cash(totals[index])}));
    box.append(line);
  });
}
function budget() {
  const box = byId('budgetOutput');

  const cups = whole('cups');
  const amount = byId('limit').value.trim();
  if (!cups || !/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)) {
    box.textContent = 'Enter a whole number of drinks and a weekly limit in dollars.';
    return;
  }
  const [dollars, fraction = ''] = amount.split('.');
  const limit = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  if(single('budget')){
    const cost=price('budget')*cups
    if(!cost){box.textContent='Enter a positive drink price with up to two decimals.';return}
    return report(box,cash(cost)+' per week',(cost===limit?'Exactly on budget':cash(Math.abs(limit-cost))+(cost>limit?' over budget':' left'))+' · '+cash(cost*52)+' over 52 weeks')
  }
  const weekly = current.cafes.map(cafe => cafe.cents * cups);
  showCosts(box, weekly, weekly.map(cost => {
    const balance = limit - cost;
    const status = balance === 0 ? 'Exactly on budget' : cash(Math.abs(balance)) + (balance < 0 ? ' over budget' : ' left');
    return status + ' · ' + cash(cost * 52) + ' estimated over 52 weeks';
  }));
}
function rewards() {
  const box = byId('rewardOutput');

  if(single('rewards')){
    const paid=whole('soloPaid',true), visits=whole('visits'), cents=price('rewards')
    if(paid===null||!visits||!cents){box.textContent='Enter a positive price, total drinks and paid drinks per reward.';return}
    const free=paid?Math.floor(visits/(paid+1)):0
    return report(box,cash((visits-free)*cents)+' total',free+' free · '+cash(free*cents)+' saved · '+cash(Math.round((visits-free)*cents/visits))+' per drink on average')
  }
  const pair = JSON.stringify(current.cafes.map(cafe => [cafe.name, cafe.cents]));
  if (rewardPair !== pair) {
    byId('stampsA').value = '';
    byId('stampsB').value = '';
    rewardPair = pair;
  }
  const visits = whole('visits');
  const stamps = ['A','B'].map((side, index) => {
    byId('rewardName' + side).textContent = current.cafes[index].name + ' · paid drinks per reward';
    return whole('stamps' + side, true);
  });
  if (!visits || stamps.includes(null)) {
    box.textContent = 'Enter the total drinks and both loyalty terms to compare.';
    return;
  }
  const free = stamps.map(count => count === 0 ? 0 : Math.floor(visits / (count + 1)));
  const totals = current.cafes.map((cafe, i) => (visits - free[i]) * cafe.cents);
  showCosts(box, totals, free.map((count, i) => count + ' free · ' + (visits - count) + ' paid · ' +
    cash(Math.round(totals[i] / visits)) + ' average per drink'));
}
byId('personalExport').onclick=()=>{
 const link=el('a',{download:'coffee-shortlist.json'})
 link.href=URL.createObjectURL(new Blob([JSON.stringify([...saved.values()],null,2)],{type:'application/json'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
const findOrder=el('input',{type:'search'})
const searchLabel=el('label',{class:'findRows',text:'Find a saved café or drink'})
const matchCount=el('span',{role:'status'})
searchLabel.append(findOrder,matchCount)
byId('savedCoffee').before(searchLabel)
findOrder.oninput=renderSaved
function renderSaved() {
  searchLabel.hidden=saved.size<2
  if(searchLabel.hidden)findOrder.value=''
  const term=findOrder.value.trim().toLowerCase()
  byId('personalExport').disabled=!saved.size
  const box = byId('savedCoffee');
  document.querySelector('[data-tool-page="shortlist"] .activeOrder').textContent=saved.size+' saved'
  box.replaceChildren();
  if (!saved.size) {
    box.textContent='Your saved orders will appear here.';
  }
  for (const [key, item] of saved) {
    if(term&&![item.drink,item.size,...item.cafes.map(c=>c.name)].some(v=>v?.toLowerCase().includes(term)))continue
    const card = el('article', {});
    card.append(el('h3', {text:item.drink + (item.size?' · '+item.size:'')}));
    for (const cafe of item.cafes) {
      card.append(el('p',{text:cafe.name + ' · ' + cash(cafe.cents) + (cafe.score ? ' · ★ ' + cafe.score + '/5' : '')}));
    }
    const open = el('button',{class:'btn primary',text:'Use comparison'});
    open.onclick = () => {
      const fields = coffeeForm.elements;
      fields.drink.value = item.drink;
      drinkField.dispatchEvent(new Event("input"));
      fields.size.value = item.size;
      fields.extras.value=item.extras||''
      fields.weight.value=item.weight||''
      item.cafes.forEach((cafe,i) => {
        const side = i ? 'B' : 'A';
        fields['name'+side].value = cafe.name;
        fields['price'+side].value = (cafe.cents / 100).toFixed(2);
        ratings[i](cafe.score || 0);
      });
      location.hash = 'compare';
      coffeeForm.requestSubmit();
    };
    const remove = el('button',{class:'btn ghost',text:'Remove'});
    remove.onclick = () => { saved.delete(key); renderSaved(); };
    if(item.cafes.length===2)card.append(open); card.append(remove);
    box.append(card);
  }
  matchCount.textContent=term?(box.children.length?box.children.length+' matching':'No matches. Clear the search to see all.') : ''
}
byId('saveCoffee').onclick = () => {
  if (!current) return;
  const key = JSON.stringify(current);
  byId('saveNote').textContent = saved.has(key) ? 'Already on your shortlist.' : 'Saved to your shortlist.';
  saved.set(key, current);
};
function showTool() {
  const links = [...document.querySelectorAll('#coffeeNav a')];
  const active = links.find(link => link.hash === location.hash) || links[0];
  const name = active.hash.slice(1);
  document.body.dataset.coffeePage = name;
  const panel = document.querySelector('[data-tool-page="'+name+'"]');
  if (name !== 'compare') {
    if(name!=='shortlist'){
      const one=single(name)
      byId(name+'Price').parentElement.hidden=!one
      if(name==='rewards'){
        byId('soloPaid').parentElement.hidden=!one
        panel.querySelector('.coffeePair').hidden=one
        panel.querySelector('.cupInputs small').hidden=one
      }
      const info=panel.querySelector('.activeOrder')
      info.replaceChildren()
      if(current){
        const toggle=el('button',{class:'btn ghost',text:one?'Use compared cafés':'Use one drink'})
        toggle.onclick=()=>{if(one)solo.delete(name);else solo.add(name);showTool()}
        if(!one)info.append(el('strong',{text:current.drink+' · '+current.size}))
        info.append(toggle)
      }
    }
  }
  for (const link of links) {
    if (link === active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  for (const section of document.querySelectorAll('[data-tool-page]')) section.hidden = section.dataset.toolPage !== name;
  byId('nextCoffee').hidden = name !== 'compare' || !current;
  if (name === 'budget') budget();
  if (name === 'rewards') rewards();
  if (name === 'shortlist') renderSaved();
  document.title = active.textContent + ' · Coffee Compare';
  window.scrollTo(0,0);
}
document.querySelector('[data-tool-page="budget"]').oninput = budget;
document.querySelector('[data-tool-page="rewards"]').oninput = rewards;
window.addEventListener('hashchange', showTool);
showTool();

const flavours = ['Iced latte','Iced mocha','Iced matcha','Lemon tea'];
const drinkField = coffeeForm.elements.drink;
const menu = byId('flavours');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const stage = byId('tasting');
const cup = stage.querySelector('.glass');
const particles = [...stage.querySelectorAll('i')];
const animations = new Set();
function stopSwitch(){
  for(const a of animations) a.cancel();
  animations.clear();
  stage.querySelector('.departing')?.remove();
}
still.addEventListener('change',stopSwitch);
function play(node,frames,duration,delay=0){
  const a=node.animate(frames,{duration,delay,easing:'cubic-bezier(.2,.72,.2,1)',fill:'backwards'});
  animations.add(a);
  a.onfinish=()=>animations.delete(a);
  return a;
}
function feature(index) {
  const page = document.body;
  const previous = page.dataset.flavour;
  [...menu.children].forEach((button,i)=>button.setAttribute('aria-pressed', String(i===index)));
  if (previous === String(index)) return;
  stopSwitch();
  const move=previous!==undefined && !still.matches && stage.offsetWidth>0;
  const drop=matchMedia('(max-width:820px)').matches?'translateY(14%)':'translateY(19%)';
  if(move){
    const old = cup.cloneNode(false);
    old.classList.add('departing');
    old.style.setProperty('--cup',getComputedStyle(page).getPropertyValue('--cup'));
    cup.before(old);
    const exit=play(old,[{transform:'none'},{transform:drop,opacity:0}],170);
    exit.onfinish=()=>{old.remove();animations.delete(exit)};
  }
  page.dataset.flavour = index;
  byId('featured').textContent = byId('watermark').textContent = flavours[index];
  if(!move)return;
  play(cup,[{transform:drop,opacity:0},{transform:'translateY(-2%)',opacity:1,offset:.83},{transform:'none'}],340,40);
  play(byId('watermark'),[{translate:'16% 0',opacity:0},{translate:'0 0',opacity:1}],320);
  play(byId('featured'),[{opacity:0,translate:'-26px 0'},{opacity:1,translate:'0 0'}],270,35);
  particles.forEach((node,i)=>play(node,[
    {transform:'translateY(80px) rotate(-60deg)',opacity:0},
    {transform:'none',opacity:1}],320,14*i));
}
let swipeStart;
stage.addEventListener('touchstart',e=>{
  swipeStart=e.touches.length===1 && !e.target.closest('button') ? e.touches[0] : null;
},{passive:true});
stage.addEventListener('touchend',e=>{
  if(!swipeStart)return;
  const dx=e.changedTouches[0].clientX-swipeStart.clientX;
  const dy=e.changedTouches[0].clientY-swipeStart.clientY;
  swipeStart=null;
  if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5)
    choose((Number(document.body.dataset.flavour)+(dx<0?1:-1)+flavours.length)%flavours.length);
},{passive:true});
function choose(index) {
  if(drinkField.value===flavours[index])return;
  drinkField.value=flavours[index];
  drinkField.dispatchEvent(new Event('input',{bubbles:true}));
}
flavours.forEach((name,i)=>{
  const button=el('button',{type:'button','aria-label':name,title:name});
  button.onclick=()=>choose(i);
  menu.append(button);
});
drinkField.addEventListener('input',()=>{
  const index=flavours.findIndex(s=>s.toLowerCase()===drinkField.value.trim().toLowerCase());
  if(index>=0) feature(index);
  else for(const button of menu.children)button.setAttribute('aria-pressed','false');
});
coffeeForm.addEventListener('reset',()=>feature(0));
byId('chooseCup').onclick=()=>{
  choose(Number(document.body.dataset.flavour));
  coffeeForm.elements.size.focus({preventScroll:true});
  byId('coffeeTitle').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
feature(0);

// Optional catalogue example. Never copy a business record or persist the example.
if(new URLSearchParams(location.search).get('start')==='example'){
  const url=new URL(location.href)
  url.searchParams.delete('start')
  history.replaceState(history.state,'',url.href)
  const notice=el('p',{text:'Sample prices · Personal example. '})
  const exit=el('button',{type:'button',class:'btn ghost',text:'Exit example'})
  notice.append(exit)
  byId('coffeeNav').after(notice)
  exit.onclick=()=>{coffeeForm.reset();location.reload()}
  for(const [key,val] of Object.entries({drink:'Iced latte',size:'Regular',priceA:'5.00',priceB:'5.50'}))coffeeForm.elements[key].value=val
  coffeeForm.requestSubmit()
}

const diary=byId('cupLog')
if(diary){
 const entries=[],form=diary.querySelector('form'),fields=form.elements
 const day=d=>d.toLocaleDateString('sv-SE')
 const date=fields.namedItem('day')
 date.max=date.value=day(new Date())
 const save=el('button',{type:'button',class:'btn ghost',text:'Save spending log'})
 const restore=el('input',{type:'file',accept:'.json,application/json'})
 const label=el('label',{text:'Restore a spending log (.json)'})
 label.append(restore)
 const status=el('p',{role:'status'})
 diary.append(save,label,status)
 save.onclick=()=>{
   const payload={format:'coffee-log-v1',entries}
   const href=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}))
   el('a',{download:'coffee-log.json',href}).click()
   setTimeout(()=>URL.revokeObjectURL(href),1500)
 }
 restore.onchange=async()=>{
   const file=restore.files[0]
   if(!file)return
   try{
     if(file.size>4000000)throw Error()
     const data=JSON.parse(await file.text())
     const valid=s=>typeof s==='string'&&s.trim()&&s.length<=60
     if(data.format!=='coffee-log-v1'||!Array.isArray(data.entries)||!data.entries.length||data.entries.length>5000)throw Error()
     const rows=data.entries.map(({cafe,drink,day:when,cents})=>{
       if(!valid(cafe)||!valid(drink)||typeof when!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(when)||
          new Date(when+'T00:00:00Z').toISOString().slice(0,10)!==when||when>day(new Date())||
          !Number.isSafeInteger(cents)||cents<0||cents>99999999)throw Error()
       return {cafe,drink,day:when,cents}
     })
     if(entries.length&&!confirm('Replace '+entries.length+' drinks in this tab with '+rows.length+' drinks from this file?'))return
     entries.splice(0,entries.length,...rows.sort((a,b)=>b.day.localeCompare(a.day)))
     renderLog();status.textContent=rows.length===1?'1 drink restored.':rows.length+' drinks restored.'
   }catch{status.textContent='Invalid spending log. Your drinks are unchanged.'}
   finally{restore.value=''}
 }
 function renderLog(){
   save.disabled=!entries.length
   const monday=new Date()
   monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
   const month=day(new Date()).slice(0,7)
   let week=0,total=0
   const list=diary.querySelector('ol')
   list.replaceChildren()
   for(const row of entries){
     if(row.day>=day(monday))week+=row.cents
     if(row.day.startsWith(month))total+=row.cents
     const li=el('li',{text:row.day+' · '+row.cafe+' · '+row.drink+' · '+cash(row.cents)+' '})
     const remove=el('button',{class:'btn ghost',text:'Remove'})
     remove.onclick=()=>{entries.splice(entries.indexOf(row),1);renderLog();form.querySelector('button').focus()}
     li.append(remove);list.append(li)
   }
   const limit=byId('limit').value.trim()
   const gap=/^\d{1,6}(\.\d{1,2})?$/.test(limit)?Math.round(Number(limit)*100)-week:null
   diary.querySelector('p[role]').textContent='Since Monday '+cash(week)+(gap===null?'':' · '+cash(Math.abs(gap))+(gap<0?' over budget':' left'))+' · This month '+cash(total)
 }
 form.onsubmit=e=>{
   e.preventDefault()
   const row=Object.fromEntries(new FormData(form))
   if(entries.length>=5000){status.textContent='Log full. Save a copy before starting a new tab.';return}
   entries.unshift({cafe:row.cafe,drink:row.drink,day:row.day,cents:Math.round(Number(row.price)*100)})
   entries.sort((a,b)=>b.day.localeCompare(a.day))
   renderLog()
   fields.namedItem('price').value=''
 }
 byId('limit').addEventListener('input',renderLog)
 diary.ontoggle=renderLog
 renderLog()
}
