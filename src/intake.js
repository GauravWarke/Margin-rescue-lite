import {checkSource,compareMatch,parseCSV,suggestRoles,photoLine} from './core.js'
import {clean,cents,validate,reference} from './monitor.js'

function requireValue(ok,message){if(!ok)throw Error(message)}
function whole(v){
 requireValue(/^[1-9]\d{0,5}$/.test(v),'Enter whole counts from 1 to 999999.')
 return Number(v)
}
function charge(v){
 if(v==='0'||/^0\.0{1,2}$/.test(v))return 0
 return cents(v)
}
export function purchase(meta,items,records){
 const {date,venue,vendor,tax,ref}=meta
 requireValue(venue&&vendor&&ref&&date&&['inc','ex','free'].includes(tax),'Complete venue, supplier, date, reference and GST before reviewing.')
 const past=records.filter(r=>!r.sample&&clean(r.venue)===clean(venue)&&clean(r.vendor)===clean(vendor))
 const key=s=>clean(s).replace(/[\s._-]/g,'')
 requireValue(!past.some(r=>key(r.ref)===key(ref)),'Already saved this bill. Review the original in Cost monitor before recording a correction.')
 const previous=past.filter(r=>r.tax===tax).sort((a,b)=>b.date.localeCompare(a.date))[0]
 requireValue(!previous||date>=previous.date,'Use the latest purchase date or a later date. Check earlier bills in a separate comparison.')
 const prior=previous?reference(records,previous.id).lines:[]
 requireValue(items.length>0&&items.length<=100,'Enter 1 to 100 items.')
 let subtotal=0
 const lines=items.map((v,i)=>{
   try{
     const ordered=whole(v.ordered),count=whole(v.count)
     requireValue(v.item&&/^\d{1,7}(?:\.\d{1,5})?$/.test(v.size)&&Number(v.size)>0,'Enter the product and a positive pack size.')
     const cost=cents(v.price)
     subtotal+=cost*ordered
     requireValue(Number.isSafeInteger(subtotal)&&subtotal<=9999999999,'Check the order quantity or price.')
     const b={item:v.item,sku:v.sku,grade:(v.grade||'').trim(),size:Number(v.size),count,unit:v.unit,ordered,price:cost/100,row:v.row}
     const candidates=prior.filter(p=>clean(p.grade||'')===clean(b.grade)&&(b.sku?p.sku===b.sku:!p.sku&&clean(p.item)===clean(b.item)))
     requireValue(candidates.length<=1,'Ambiguous product. Compare the original invoices first.')
     const match=candidates[0]
     requireValue(!match||clean(match.item)===clean(b.item),'Product name changed for this code. Review the two invoices before matching.')
     requireValue(!match||match.invoiceDate<date,'This item already has a price on this date. Check for a duplicate.')
     const a=match?{item:match.item,grade:match.grade||'',sku:match.sku,size:match.size,unit:match.unit,count:match.count,price:match.price,ordered:match.ordered,row:match.row}:null
     const check=compareMatch({a:a||b,b})
     requireValue(check.reliable,check.reason)
     return {a,b,priorRef:match?.reference||null,priorDate:match?.invoiceDate||null,usage:null,events:[]}
   }catch(e){throw Error('Item '+(i+1)+' · '+e.message)}
 })
 const freight=charge(meta.freight),discount=charge(meta.discount)
 requireValue(discount<=subtotal,'Discount exceeds goods subtotal.')
 const total=subtotal-discount+freight
 requireValue(total===cents(meta.total),'Calculated A$'+(total/100).toFixed(2)+' differs from the entered total. Check prices, freight and discounts.')
 const record={venue,vendor,date,tax,ref,sample:false,intake:true,currency:'AUD',source:meta.source,subtotal,freight,discount,total,lines,id:crypto.randomUUID(),created:new Date().toISOString()}
 validate([...records,record])
 return record
}
export function readTable(rows,roles){
 requireValue(rows.length>=2&&rows.length<=101&&rows.every(r=>r.length===roles.length),'Use a header and up to 100 rows with consistent columns.')
 checkSource(rows)
 const used=roles.filter(Boolean)
 requireValue(new Set(used).size===used.length,'Map each column once.')
 for(const role of ['item','pack_size','unit','pack_price'])requireValue(used.includes(role),'Map '+role+' first. Use prices for one full pack.')
 rows[0].forEach((h,i)=>{if(/gst|tax/i.test(h))requireValue(roles[i]==='gst_basis','Map GST and check each row.')})
 const items=rows.slice(1).map((r,i)=>{
   const get=k=>(r[roles.indexOf(k)]||'').trim()
   return {row:i+2,item:get('item'),grade:get('grade'),sku:get('sku'),size:get('pack_size'),count:get('pack_count'),ordered:get('packs_ordered'),
      unit:get('unit'),price:get('pack_price').replace(/^A?\$/,''),date:get('invoice_date'),tax:get('gst_basis')}
 })
 for(const [field,role] of [['tax','gst_basis'],['date','invoice_date']]){
   if(used.includes(role))requireValue(items.every(x=>x[field]&&x[field]===items[0][field]),'Use one '+role+' for the whole invoice. Split mixed bills.')
 }
 if(used.includes('gst_basis'))requireValue(['ex','inc','free'].includes(items[0].tax),'Use ex, inc or free. Split mixed GST bills before import.')
 return items
}
export function sheetRows(text){
 const rows=parseCSV(text)
 requireValue(rows.length>1&&rows[0].length<=32,'Use a CSV or one worksheet with a heading row and up to 32 columns.')
 return {rows,roles:suggestRoles(rows[0])}
}
export function recognise(text){
 return text.split(/\r?\n/).map((s,i)=>{
   const p=photoLine(s.replace(/\s+/g,' '))
   return p?{item:p.item,count:p.pack_count,size:p.pack_size,unit:p.unit,price:p.price,row:i+1}:null
 }).filter(Boolean)
}

// One AUD supplier bill at a time. Never infer pack quantity or GST basis.
export function xeroBill(rows){
 const keys=rows[0].map(x=>clean(x).replace(/[ *._-]/g,''))
 if(!keys.includes('contactname')||!keys.includes('invoicenumber'))return null
 const lines=rows.slice(1)
 requireValue(lines.length>0&&lines.length<=100&&lines.every(r=>r.length===keys.length),'Choose one Xero bill with 1–100 complete lines.')
 const col=k=>keys.indexOf(k)
 const value=(row,k)=>row[col(k)]?.trim()||''
 for(const k of ['contactname','invoicenumber','invoicedate','description','quantity','unitamount','taxtype','currency','inventoryitemcode','discountrate','discount']){
   requireValue(keys.filter(x=>x===k).length<=1,'Remove duplicate Xero columns.')
 }
 const common=k=>{
   const first=value(lines[0],k)
   requireValue(first&&lines.every(r=>value(r,k)===first),'Use one Xero bill with a consistent '+k+'.')
   return first
 }
 const vendor=common('contactname'),ref=common('invoicenumber'),raw=common('invoicedate')
 requireValue(vendor.length<=60&&ref.length<=80,'Check supplier and reference lengths.')
 const date=raw.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,'$3-$2-$1')
 requireValue(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'Use DD/MM/YYYY or ISO invoice dates.')
 if(col('currency')>=0)requireValue(common('currency')==='AUD','Only AUD bills are supported.')
 const tax=common('taxtype')
 const items=lines.map((r,i)=>{
   const item=value(r,'description'),ordered=value(r,'quantity'),price=value(r,'unitamount')
   requireValue(item&&/^\d+(?:\.0+)?$/.test(ordered)&&Number(ordered)>0,'Check item names and whole packs on line '+(i+2))
   for(const k of ['discount','discountrate'])requireValue(!value(r,k)||/^0(?:\.0+)?$/.test(value(r,k)),'Use net pack prices for discounted bills.')
   cents(price)
   return {row:i+2,item,sku:value(r,'inventoryitemcode'),ordered:String(Number(ordered)),price,date,size:'',count:'',unit:''}
 })
 return {vendor,ref,tax,items}
}
