export async function onRequest({request,env,next}) {
 const response=await next()
 const {pathname}=new URL(request.url)
 if (request.method==='GET' && ['/', '/index.html'].includes(pathname) && response.ok && response.headers.get('Content-Type')?.includes('text/html') && request.headers.get('DNT')!=='1' && request.headers.get('Sec-GPC')!=='1') {
   try {env.VISITS?.writeDataPoint({indexes:['v3'],blobs:['page_view'],doubles:[1]})}catch{}
 }
 return response
}
