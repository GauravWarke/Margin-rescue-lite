import assert from 'node:assert/strict';
import {recipeCost} from '../core.js';
const calc=w=>recipeCost([{qty:'18',row:{reliable:true,dimension:'mass',unitA:34,unitB:34/.9}}],'5.50','0.25','500',w);
for(const v of ['','-1','100','1e1','NaN','101'])assert.equal(calc(v),null);
assert.equal(calc(null).annual.toFixed(2),'1768.00');
assert.equal(calc('10').annual.toFixed(2),'1964.44');
assert.equal(calc('10').before.toFixed(2),'0.93');
console.log('9 waste checks passed');
