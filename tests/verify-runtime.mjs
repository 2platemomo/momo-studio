import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const manifest=JSON.parse(await readFile(new URL('../docs/runtime-integrity.json',import.meta.url),'utf8'));
for(const entry of manifest.files){
  const data=await readFile(new URL('../'+entry.path,import.meta.url));
  const digest=createHash('sha256').update(data).digest('hex');
  if(data.length!==entry.bytes||digest!==entry.sha256)throw new Error('Runtime integrity mismatch: '+entry.path);
}
console.log('Verified '+manifest.files.length+' pinned runtime assets.');
