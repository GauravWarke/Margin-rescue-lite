import assert from 'node:assert/strict'
import {available,billData,orderData,readConnection} from '../server/connections.mjs'
const env={MR_CONNECTION_OWNER:'a',XERO_TENANT_ID:'test',XERO_ACCESS_TOKEN:'mock',SQUARE_LOCATION_ID:'west',SQUARE_ACCESS_TOKEN:'mock'}
assert.deepEqual(available('b',env),[])
assert.deepEqual(available('a',env),['xero','square'])
const id='00000000-0000-4000-8000-000000000001'
const invoice={InvoiceID:id,Type:'ACCPAY',Status:'AUTHORISED',CurrencyCode:'AUD',LineAmountTypes:'Exclusive',Total:11,Contact:{Name:'Coffee'},InvoiceNumber:'INV2',DateString:'2026-12-25T00:00:00',LineItems:[{Description:'Beans',Quantity:1,UnitAmount:10,TaxType:'INPUT'}]}
const order={id:'one',location_id:'west',state:'COMPLETED',line_items:[{name:'Latte',quantity:'2',total_money:{amount:1100,currency:'AUD'},total_tax_money:{amount:100,currency:'AUD'}}]}
assert.throws(()=>billData({...invoice,CurrencyCode:'USD'},id))
assert.throws(()=>orderData(order,'one','east'))
assert.throws(()=>orderData({...order,returns:[{}]},'one','west'))
let calls=0
global.fetch=async(url,options)=>{
 calls++
 assert.equal(options.method,undefined)
 assert.equal(options.headers.Authorization,'Bearer mock')
 if(url==='https://api.xero.com/api.xro/2.0/Invoices/'+id)return Response.json({Invoices:[invoice]})
 assert.equal(url,'https://connect.squareupsandbox.com/v2/orders/one')
 return Response.json({order})
}
await assert.rejects(readConnection('b','xero',id,env))
assert.equal(calls,0)
assert.equal((await readConnection('a','xero',id,env)).items[0].price,'10')
assert.equal((await readConnection('a','square','one',env)).lines[0].price,500)
console.log('Read-only connector fixture checks passed')
