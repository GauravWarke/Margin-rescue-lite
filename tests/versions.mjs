import assert from 'node:assert/strict'
import {purchase} from '../src/intake.js'
import {revise,analyse,reference} from '../src/monitor.js'
const meta={venue:'A',vendor:'North',date:'2026-12-01',ref:'01',tax:'ex',source:'Manual',freight:'0',discount:'0',total:'34'}
const v={item:'Beans',grade:'Dark',sku:'A',ordered:'1',size:'1',unit:'kg',count:'1',price:'34',row:1}
const first=purchase(meta,[v],[])
const newer={...meta,date:'2026-12-02',ref:'02'}
for(const vendor of ['South','North']){
 const b=purchase({...newer,vendor},[{...v,grade:'Light'}],[first])
 assert.equal(b.lines[0].a,null)
}
assert.equal(purchase({...newer,vendor:'South'},[v],[first]).lines[0].a,null)
const second=purchase(newer,[{...v,grade:'dark',size:'900',unit:'g'}],[first])
const rows=[first,second]
assert.equal(second.lines[0].priorRef,'01')
assert.equal(analyse(rows)[0].points.length,1)
const changes={ordered:'2',price:'33',total:'66',usage:'5',reason:'Checked delivery'}
assert.throws(()=>revise(rows,first,first.lines[0],changes))
assert.throws(()=>revise(rows,second,second.lines[0],{...changes,total:'34'}))
const next=revise(rows,second,second.lines[0],changes)
assert.equal(next[1].lines[0].revisions[0].price,34)
assert.equal(reference(next,second.id).lines[0].price,33)
assert.equal(second.lines[0].b.price,34)
console.log('Grade, supplier, pack versions and corrections passed')
