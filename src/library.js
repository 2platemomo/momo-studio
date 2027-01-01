const DB='momo-studio-library';
function open() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('takes',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
export async function library(action, value) {
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('takes',action==='list'?'readonly':'readwrite');
    const store=tx.objectStore('takes');
    const req=action==='list'?store.getAll():action==='save'?store.put(value):action==='delete'?store.delete(value):store.clear();
    let result;req.onsuccess=()=>{result=req.result;};
    tx.oncomplete=()=>{db.close();resolve(result);};
    tx.onerror=()=>{db.close();reject(tx.error);};
    tx.onabort=()=>{db.close();reject(tx.error||new Error('Storage aborted'));};
  });
}