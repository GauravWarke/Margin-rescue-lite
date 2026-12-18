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
      current = compareCafeCoffee(values);
      byId('nextCoffee').hidden = false;
      const {drink, size, cafes, cheaper, difference} = current;
      const summary = cheaper === null ? 'Both cafés charge the same price.' :
        cafes[cheaper].name + ' costs ' + money(difference / 100) + ' less per drink.';
      output.replaceChildren(el('small', {text: drink + ' · ' + size}), el('h3', {text: summary}),
        ...cafes.map(cafe => el('p', {text: cafe.name + ' · ' + money(cafe.cents / 100) +
          (cafe.score === null ? ' · Unrated' : ' · Your rating ' + cafe.score + '/5')})));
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
function startPrompt(box) {
  box.replaceChildren(el('a', {href:'#compare', text:'Compare two coffees first →'}));
}
function showCosts(box, totals, details) {
  const gap = Math.abs(totals[0] - totals[1]);
  const best = current.cafes[totals[0] < totals[1] ? 0 : 1];
  box.replaceChildren(el('h3', {text: gap ? best.name + ' costs ' + cash(gap) + ' less' : 'Same total at both cafés'}));
  box.append(el('p', {text: current.drink + ' · ' + current.size}));
  current.cafes.forEach((cafe, index) => {
    const line = el('article', {});
    line.append(el('strong', {text:cafe.name + ' · ' + cash(totals[index])}), el('div',{text:details[index]}));
    box.append(line);
  });
}
function budget() {
  const box = byId('budgetOutput');
  if (!current) return startPrompt(box);
  const cups = whole('cups');
  const amount = byId('limit').value.trim();
  if (!cups || !/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)) {
    box.textContent = 'Enter a whole number of drinks and a weekly limit in dollars.';
    return;
  }
  const [dollars, fraction = ''] = amount.split('.');
  const limit = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  const weekly = current.cafes.map(cafe => cafe.cents * cups);
  showCosts(box, weekly, weekly.map(cost => {
    const balance = limit - cost;
    const status = balance === 0 ? 'Exactly on budget' : cash(Math.abs(balance)) + (balance < 0 ? ' over budget' : ' left');
    return status + ' · ' + cash(cost * 52) + ' estimated over 52 weeks';
  }));
}
function rewards() {
  const box = byId('rewardOutput');
  if (!current) return startPrompt(box);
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
function renderSaved() {
  const box = byId('savedCoffee');
  box.replaceChildren();
  if (!saved.size) {
    box.append(el('a', {href:'#compare', text:'Compare coffees and save your first pair →'}));
  }
  for (const [key, item] of saved) {
    const card = el('article', {});
    card.append(el('h3', {text:item.drink + ' · ' + item.size}));
    for (const cafe of item.cafes) {
      card.append(el('p',{text:cafe.name + ' · ' + cash(cafe.cents) + (cafe.score ? ' · ★ ' + cafe.score + '/5' : '')}));
    }
    const open = el('button',{class:'btn primary',text:'Use comparison'});
    open.onclick = () => {
      const fields = coffeeForm.elements;
      fields.drink.value = item.drink;
      drinkField.dispatchEvent(new Event("input"));
      fields.size.value = item.size;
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
    card.append(open,remove);
    box.append(card);
  }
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
function feature(index) {
  const page = document.body;
  page.dataset.flavour = index;
  byId('featured').textContent = byId('watermark').textContent = flavours[index];
  [...menu.children].forEach((button,i)=>button.setAttribute('aria-pressed', String(i===index)));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelector('.glass').animate([{opacity:.2,transform:'translateY(16px) rotate(-4deg)'},{opacity:1,transform:'none'}],{duration:380,easing:'ease-out'});
  }
}
function choose(index) {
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
