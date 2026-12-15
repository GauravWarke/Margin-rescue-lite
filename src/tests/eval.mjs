import assert from 'node:assert/strict';
import {compareInvoices,parseNumber,summarise,parseInvoice} from '../core.js';
const header='item,pack_size,unit,pack_count,pack_price\n';
const line=(name,price=10)=>header+name+',1,kg,1,'+price;
const cases=[];
for(const product of ['Paper cups','Coffee beans','Oat milk','Olive oil','Bread flour','Dark chocolate','Green tea','Brown sugar','Ground almonds','Cream cheese']){
 const [a,b]=product.split(' ');
 for(const [left,right,expected] of [[product,product,'auto'],[product,b+' '+a,'auto'],[product+' 8oz',product+' 12oz','review'],[product+' premium',product+' standard','review'],[product,product+' organic','review'],[product,'Zebra napkins','unmatched']]){
 const row=compareInvoices(line(left),line(right,12)).rows[0];
 const actual=!row?'unmatched':row.status==='auto'?'auto':'review';
 cases.push([left,right,expected,actual,actual===expected?'Pass':'Fail']);
 assert.equal(actual,expected,left);
 if(row)assert.equal(summarise([row]).compared,0);
 }}
for(const bad of ['34abc','3,4','1e3','Infinity','1 2'])assert.ok(Number.isNaN(parseNumber(bad)));
for(const h of ['unit_price','amount','line_price','cost'])assert.ok(parseInvoice(line('Tea').replace('pack_price',h)).errors.length);
assert.equal(compareInvoices(line('Tea')+'\nTea,2,kg,1,11',line('Tea')).rows[0].status,'needs_check');
console.log(JSON.stringify(cases));
