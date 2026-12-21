import {fileURLToPath} from 'node:url';
import {copySnapshot} from '../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/scripts/Measurement/Snapshot.mjs';

/// Creates an isolated local host with no remote bindings or credentials.
export async function measureCollection({Miniflare,build,path,steps,preview}) {
 const entry=fileURLToPath(new URL('../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/scripts/Measurement/MeasuredTransaction.mjs',import.meta.url));
 const bundle=await build({entryPoints:[entry],bundle:true,format:'esm',write:false,external:['cloudflare:workers']});
 const source=bundle.outputFiles[0].text;
const mf=new Miniflare({compatibilityDate:'2026-07-29',modules:[
 {type:'ESModule',path:'worker.mjs',contents:source}
],resourcePersistencePath:path+'.meter',durableObjects:{LOCAL:{className:'Meter',useSQLite:true}}});
async function send(input){
 const body=Buffer.isBuffer(input)?input:JSON.stringify(input);
 const response=await mf.dispatchFetch('https://local.invalid/',{method:'POST',body});
 if(!response.ok)throw Error(await response.text());
 return response;
}

try {
 if(!steps) return await copySnapshot(path,send);
 return await (await send({steps,preview})).json();
} finally {await mf.dispose()}
}
