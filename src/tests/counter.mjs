import {onRequest} from '../../functions/_middleware.js'
import assert from 'node:assert/strict'
const records=[]
for(const [path,headers] of [['/?private=test',{}],['/ocr/file',{}],['/',{DNT:'1'}],['/',{'Sec-GPC':'1'}]]){
 const request=new Request('https://example.org'+path,{headers})
 const response=await onRequest({request,env:{VISITS:{writeDataPoint:x=>records.push(x)}},next:async()=>new Response('ok',{headers:{'Content-Type':'text/html'}})})
 assert.equal(await response.text(),'ok')
}
assert.deepEqual(records,[{indexes:['v3'],blobs:['page_view'],doubles:[1]}])
console.log('Page view privacy tests passed')
