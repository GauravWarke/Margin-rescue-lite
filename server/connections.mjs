import {request} from './providers.mjs'
import {xeroBill} from '../src/intake.js'

export function available(owner,env=process.env){
 if(!owner||owner!==env.MR_CONNECTION_OWNER)return []
 return [
   ...(env.XERO_TENANT_ID&&env.XERO_ACCESS_TOKEN?['xero']:[]),
   ...(env.SQUARE_LOCATION_ID&&env.SQUARE_ACCESS_TOKEN?['square']:[])
 ]
}
function check(ok){if(!ok)throw Error('Review the source document or use file import.')}
export function billData(invoice,id){
 check(invoice?.InvoiceID===id&&invoice.Type==='ACCPAY'&&['AUTHORISED','PAID'].includes(invoice.Status))
 check(invoice.CurrencyCode==='AUD'&&['Exclusive','Inclusive','NoTax'].includes(invoice.LineAmountTypes))
 check(Array.isArray(invoice.LineItems)&&invoice.LineItems.length>0&&invoice.LineItems.length<=100)
 const date=invoice.DateString?.slice(0,10)
 const rows=invoice.LineItems.map(l=>{
   check(!l.DiscountRate&&!l.DiscountAmount&&l.Description&&l.Quantity>0&&l.UnitAmount>0)
   return [invoice.Contact?.Name,invoice.InvoiceNumber,date,l.Description,String(l.Quantity),String(l.UnitAmount),l.TaxType,'AUD',l.ItemCode||'']
 })
 const data=xeroBill([['ContactName','InvoiceNumber','InvoiceDate','Description','Quantity','UnitAmount','TaxType','Currency','InventoryItemCode'],...rows])
 check(Number.isFinite(invoice.Total)&&invoice.Total>0)
 return {...data,basis:invoice.LineAmountTypes,total:invoice.Total}
}
export function orderData(order,id,location){
 check(order?.id===id&&order.location_id===location&&order.state==='COMPLETED')
 check(!order.returns?.length&&!order.refunds?.length&&!order.service_charges?.length&&!order.total_discount_money?.amount)
 check(order.line_items?.length>0&&order.line_items.length<=300)
 const lines=new Map()
 for(const line of order.line_items){
   check(!line.modifiers?.length&&!line.total_discount_money?.amount&&/^[1-9]\d{0,5}$/.test(line.quantity))
   const name=[line.name,line.variation_name].filter(Boolean).join(' · ')
   check(line.name&&name.length<=65&&!/[\r\n\t]/.test(name))
   const total=line.total_money,tax=line.total_tax_money
   check(total?.currency==='AUD'&&tax?.currency==='AUD'&&Number.isSafeInteger(total.amount)&&Number.isSafeInteger(tax.amount)&&tax.amount>=0)
   const net=total.amount-tax.amount,qty=Number(line.quantity)
   check(net>0&&net%qty===0)
   const prev=lines.get(name)
   check(!prev||prev.price===net/qty)
   lines.set(name,{name,price:net/qty,qty:(prev?.qty||0)+qty})
 }
 return {lines:[...lines.values()]}
}
export async function readConnection(owner,provider,id,env=process.env){
 check(available(owner,env).includes(provider)&&typeof id==='string')
 if(provider==='xero'){
   check(/^[0-9a-f-]{36}$/i.test(id))
   const data=await request('https://api.xero.com/api.xro/2.0/Invoices/'+id,{headers:{Authorization:'Bearer '+env.XERO_ACCESS_TOKEN,'Xero-tenant-id':env.XERO_TENANT_ID,Accept:'application/json'}})
   return billData(data.Invoices?.[0],id)
 }
 check(/^[a-zA-Z0-9_-]{1,100}$/.test(id))
 const host=env.VERCEL_ENV==='production'?'connect.squareup.com':'connect.squareupsandbox.com'
 const data=await request('https://'+host+'/v2/orders/'+id,{headers:{Authorization:'Bearer '+env.SQUARE_ACCESS_TOKEN}})
 return orderData(data.order,id,env.SQUARE_LOCATION_ID)
}
