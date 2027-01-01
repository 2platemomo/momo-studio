import { readdir,readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const paths=['dist/index.html',...(await readdir('dist/assets')).filter(x=>/\.(js|css)$/.test(x)).map(x=>'dist/assets/'+x)];
const result=[];
for(const path of paths){const data=await readFile(path);result.push({path,bytes:data.length,gzipBytes:gzipSync(data).length});}
console.log(JSON.stringify({note:'Static build sizes only. Model and browser performance are unmeasured.',files:result},null,2));