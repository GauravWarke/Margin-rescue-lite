// Local-only readers. Imported content is shown as text and never evaluated.
const fail=msg=>{throw Error(msg)}
const utf=new TextDecoder('utf-8',{fatal:true})
async function workbook(file){
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 const bad=()=>fail('Use a simple, single-sheet XLSX with values only or export it as CSV.')
 let end=bytes.length-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0||u16(end+10)>200)bad()
 let i=u32(end+16)
 const files=new Map()
 for(let n=0;n<u16(end+10);n++){
   if(u32(i)!==0x02014b50)bad()
   const name=utf.decode(bytes.slice(i+46,i+46+u16(i+28)))
   if(files.has(name)||/vbaProject|externalLinks/i.test(name))bad()
   files.set(name,{offset:u32(i+42),size:u32(i+20),method:u16(i+10)})
   i+=46+u16(i+28)+u16(i+30)+u16(i+32)
 }
 if([...files.keys()].filter(s=>/^xl\/worksheets\/[^/]+\.xml$/.test(s)).length!==1)bad()
 async function read(name){
   const entry=files.get(name)
   if(!entry)bad()
   const {offset:o,size,method}=entry
   if(u32(o)!==0x04034b50||![0,8].includes(method)||u16(o+6)&1)bad()
   const start=o+30+u16(o+26)+u16(o+28)
   let stream=file.slice(start,start+size).stream()
   if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   const reader=stream.getReader(),chunks=[]
   let length=0
   for(;;){
     const {done,value}=await reader.read()
     if(done)break
     if((length+=value.length)>1500000){await reader.cancel();bad()}
     chunks.push(value)
   }
   const text=utf.decode(await new Blob(chunks).arrayBuffer())
   if(/<!DOCTYPE|<!ENTITY/i.test(text))bad()
   const doc=new DOMParser().parseFromString(text,'application/xml')
   if(doc.querySelector('parsererror,f'))bad()
   return doc
 }
 const strings=files.has('xl/sharedStrings.xml')?[...(await read('xl/sharedStrings.xml')).querySelectorAll('si')].map(e=>e.textContent):[]
 const sheet=await read('xl/worksheets/sheet1.xml')
 const rows=[]
 let width=0
 for(const row of sheet.querySelectorAll('sheetData > row')){
   if(rows.length>=101||Number(row.getAttribute('r'))!==rows.length+1||row.getAttribute('hidden')==='1')bad()
   const cells=[]
   for(const cell of row.querySelectorAll('c')){
     const col=cell.getAttribute('r')?.match(/^([A-Z]{1,2})\d+$/)?.[1]
     if(!col)bad()
     const idx=[...col].reduce((a,c)=>26*a+c.charCodeAt(0)-64,0)-1
     if(idx>=32||idx in cells)bad()
     const type=cell.getAttribute('t'),v=cell.querySelector('v')?.textContent??''
     if(![null,'n','s','str','inlineStr'].includes(type))bad()
     cells[idx]=type==='s'?(strings[Number(v)]??bad()):type==='inlineStr'?cell.textContent:v
   }
   width=Math.max(width,cells.length)
   rows.push(cells)
 }
 return rows.map(r=>Array.from({length:width},(_,j)=>'"'+(r[j]||'').replaceAll('"','""')+'"').join(',')).join('\n')
}
async function pdfText(file,scan){
 const pdf=await import('./pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
 const job=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useWasm:false,maxImageSize:12000000,disableFontFace:true})
 try{
   const doc=await job.promise
   if(doc.numPages>8)fail('Split PDFs into at most eight pages.')
   const pages=[]
   for(let i=1;i<=doc.numPages;i++){
     const page=await doc.getPage(i)
     const {items}=await page.getTextContent()
     let text=items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim()
     if(!text){
       const box=page.getViewport({scale:1})
       const viewport=page.getViewport({scale:Math.min(2,2200/Math.max(box.width,box.height))})
       const canvas=document.createElement('canvas')
       canvas.width=viewport.width;canvas.height=viewport.height
       await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
       text=await scan(canvas)
     }
     pages.push(text)
   }
   return pages.join('\n')
 }finally{await job.destroy()}
}
export async function readDocument(file,scan){
 if(file.size>8000000)fail('Choose a file under 8 MB.')
 const ext=file.name.split('.').pop().toLowerCase()
 if(ext==='xlsx')return {table:await workbook(file)}
 if(ext==='csv')return {table:utf.decode(await file.arrayBuffer())}
 if(ext==='pdf')return {text:await pdfText(file,scan)}
 if(['jpg','jpeg','webp','png'].includes(ext))return {text:await scan(file)}
 fail('Choose a PDF, CSV, XLSX or clear invoice photo.')
}
