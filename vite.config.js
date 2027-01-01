import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
const headers={};
for(const line of readFileSync(new URL('./public/_headers',import.meta.url),'utf8').split(/\r?\n/)){
  const match=line.match(/^ {2}(X-Content-Type-Options|Referrer-Policy|Permissions-Policy|X-Frame-Options|Content-Security-Policy): (.+)$/);
  if(match)headers[match[1]]=match[2];
}
export default defineConfig({cacheDir:process.env.MOMO_TEST_VITE?'.cache/vite-test':'.cache/vite',worker:{format:'es'},build:{target:'es2022'},server:{fs:{strict:true},watch:{ignored:['**/.tmp/**','**/.cache/**','**/docs/**']},proxy:{'/momo-gateway':{target:'http://127.0.0.1:'+(process.env.MOMO_GATEWAY_PORT||8767),rewrite:path=>path.replace(/^\/momo-gateway/,'')}}},preview:{headers}});
