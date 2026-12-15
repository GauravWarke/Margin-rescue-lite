import {compareInvoices} from '../core.js';
import assert from 'node:assert/strict';
const dataset=[];
const header='item,pack_size,unit,pack_count,pack_price\n';
function check(kind,old,current,expected,gst=['ex','ex']){
 const res=compareInvoices(header+old,header+current,gst),r=res.rows[0];
 const actual=res.errors.length?'invalid':!r?'unmatched':r.reason?.includes('Duplicate')?'blocked':!r.reliable?'incompatible':r.status==='needs_check'?'review':Number(r.pct.toFixed(6));
 assert.equal(actual,expected,kind+' '+old);
 dataset.push({kind,old,current,gst,expected,actual})
}
for(let i=1;i<=25;i++){
 const n='Blend '+i, a=n+',1,kg,1,'+i;
 check('increase',a,n+',1,kg,1,'+(i*2),100);
 check('conversion',a,n+',1000,g,1,'+i,0);
 check('multipack',a,n+',250,g,4,'+i,0);
 check('smaller pack',a,n+',800,g,1,'+i,25);
 check('variant',a,n+' organic,1,kg,1,'+i,'review');
 check('duplicate',a+'\n'+a,a,'blocked');
 check('GST',a,a,'invalid',['inc','ex']);
 check('bad amount',a,a+'oops','invalid');
 check('incompatible',a,n+',1,L,1,'+i,'incompatible');
 check('missing count',a,n+',1,kg,,'+i,'invalid');
}
console.log(JSON.stringify(dataset,null,2))
