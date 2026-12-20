// Only confirmed monitor snapshots belong here. Never pass in files or raw invoice rows.
const name='margin-rescue-history', store='monitor', key='current'
const conflict='History changed in another tab. Export this tab and reload first.'

async function open(create){
 if(!create && indexedDB.databases && !(await indexedDB.databases()).some(db=>db.name===name))return null
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(name,1)
  let cancelled=false
  request.onblocked=()=>{
   cancelled=true
   reject(Error('Close other Margin Rescue tabs and retry.'))
  }
  request.onupgradeneeded=()=>{
   if(cancelled||!create){
    request.transaction.abort()
    if(!cancelled)resolve(null)
   }else request.result.createObjectStore(store)
  }
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   if(cancelled)request.result.close()
   else resolve(request.result)
  }
 })
}

// Read and compare inside the same transaction so concurrent saves cannot overwrite each other.
export async function deviceHistory(change){
 const db=await open(!!change)
 if(!db)return null
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(store,change?'readwrite':'readonly')
   const table=tx.objectStore(store), read=table.get(key)
   let current=null,failure
   tx.oncomplete=()=>resolve(current)
   tx.onabort=()=>reject(failure||tx.error||Error('History update cancelled.'))
   read.onsuccess=()=>{
    current=read.result??null
    if(!change)return
    try{
     if(current!==change.expected)throw Error(conflict)
     if(change.data===null)table.delete(key)
     else table.put(change.data,key)
    }catch(error){failure=error;tx.abort()}
   }
  })
 }finally{db.close()}
}
