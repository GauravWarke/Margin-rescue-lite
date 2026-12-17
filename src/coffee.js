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
    coffeeForm.addEventListener('reset', () => rate(0));
  }
  let comparing = false;
  function refreshCoffee() {
    output.replaceChildren();
    if (!comparing) return;
    const values = Object.fromEntries(new FormData(coffeeForm));
    values.nameA = values.nameA.trim() || 'First café';
    values.nameB = values.nameB.trim() || 'Second café';
    try {
      const {drink, size, cafes, cheaper, difference} = compareCafeCoffee(values);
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
    output.replaceChildren();
  });
  coffeeForm.addEventListener('submit', event => {
    event.preventDefault();
    comparing = true;
    refreshCoffee();
    output.focus();
  });
}
