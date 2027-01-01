function parts(namespace,revision,path){
  const repository=namespace.split('/'),relative=path.split('/');
  const segments=[...repository,revision,...relative];
  if(repository.length!==2||segments.some(part=>!part||part==='.'||part==='..'||part.includes('\\')||part.includes(':')))throw new Error('Invalid model path');
  return segments;
}
async function resolve(root,segments,create){
  let current=root;
  for(const segment of segments.slice(0,-1))current=await current.getDirectoryHandle(segment,create?{create:true}:undefined);
  return current.getFileHandle(segments.at(-1),create?{create:true}:undefined);
}
export async function readStoredModel(root,namespace,revision,path,verify){
  if(!root)return null;
  let file;
  try{file=await resolve(root,parts(namespace,revision,path),false);}
  catch(error){if(error?.name==='NotFoundError')return null;throw error;}
  const bytes=await (await file.getFile()).arrayBuffer();
  try{await verify(bytes);return bytes;}
  catch{return null;}
}
export async function saveStoredModel(root,namespace,revision,path,bytes){
  const file=await resolve(root,parts(namespace,revision,path),true);
  const writable=await file.createWritable();
  try{await writable.write(bytes);await writable.close();}
  catch(error){await writable.abort().catch(()=>{});throw error;}
}
