import assert from 'node:assert/strict';
class Element{
 constructor(){this.dataset={};this.children=[];this.classList={toggle(){}};this.value=''}
 append(...kids){this.children.push(...kids)}
 replaceChildren(...kids){this.children=kids}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this[k]=v}
 add(){}
 scrollIntoView(){}
}
const ids={};
globalThis.document={getElementById:k=>ids[k]??=new Element(),createElement:()=>new Element(),createTextNode:t=>t,querySelectorAll:()=>[]};
globalThis.location={origin:"https://example.org"};
globalThis.Option=Element;
await import('../app.js');
ids['btn-sample'].click();
assert.equal(ids.results.hidden,false);
assert.match(ids.draft.value,/coffee/i);
assert.ok(ids.priority.children.length>0);
console.log('Sample rendering logic passed with simulated DOM');
