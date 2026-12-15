import assert from 'node:assert/strict';
import {compareInvoices,parseCSV,summarise,toCSV,supplierDraft,rowKey} from '../core.js';
const csv=s=>'item,pack_size,unit,pack_count,pack_price\n'+s;
const base=csv('Coffee,1,kg,1,34');
for(const bad of ['Coffee,,kg,1,34','Coffee,1,,1,34','Coffee,1,kg,,34','Coffee,1,kg,1,','Coffee,1,kg,1,3"4"','Coffee,1,kg,1,34abc','Coffee,1,kg,1.5,34','Coffee,$1,kg,1,34']){
 assert.ok(compareInvoices(base,csv(bad)).errors.length,bad);
}
for(const gst of [['inc','ex'],['',''],['ex','free']])assert.ok(compareInvoices(base,base,gst).errors.length);
for(const u of ['L','carton','unknown'])assert.equal(compareInvoices(base,csv('Coffee,1,'+u+',1,34')).rows[0].reliable,false);
let r=compareInvoices(base,csv('Coffee,900,g,1,34')),row=r.rows[0];
assert.equal((summarise(r.rows,{[rowKey(row)]:'confirmed'}, {[rowKey(row)]:10}).weeklyImpact*52).toFixed(2),'1964.44');
assert.equal(row.b.raw,'Coffee,900,g,1,34');
r=compareInvoices(csv('Paper cups 8oz,100,each,1,10'),csv('Paper cups 12oz,100,each,1,12'));
const key=rowKey(r.rows[0]);
for(const d of [{},{[key]:'rejected'}]){
 assert.equal(summarise(r.rows,d,{[key]:20}).weeklyImpact,0);
 assert.equal(parseCSV(toCSV(r,d,{[key]:20}))[1].slice(3,9).filter((_,i)=>i!==2).join(''),'');
 assert.ok(!supplierDraft(r.rows,d).includes('cups'));
}
const formula=csv('=BAD,1,kg,1,12');
assert.ok(parseCSV(toCSV(compareInvoices(formula,formula),{},{}))[1][1].startsWith("'"));
assert.equal(compareInvoices(base,csv('Coffee premium,1,kg,1,1\nCoffee,1,kg,1,2')).rows[0].b.item,'Coffee');
console.log('Regression suite passed');
