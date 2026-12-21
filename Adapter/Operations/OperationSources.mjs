import {readdir} from 'node:fs/promises';
import {join} from 'node:path';

export async function operationSources(project) {
 const host = '.build/checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/src';
 const modules = await readdir(join(project,host), {recursive:true});
 return ['.build/operations/DatabaseOperations.ts','.build/operations/TransactionSession.ts','.build/operations/CollectionSession.ts',
   ...modules.filter(name=>/\.(ts|js)$/.test(name)).map(name=>join(host,name))];
}
