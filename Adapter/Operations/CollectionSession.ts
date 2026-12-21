// Materialized by the service adapter under the application build root.
import { StorageKitDurableObjectHost } from "../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/src/index";
export { RevisionReads } from "../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/src/RevisionReads";
export { readProjection } from "../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/src/BoundReads";
import { applyChanges, type Mutation } from "../checkouts/storage-kit/Workers/CloudflareDurableObjectStorageHost/src/BoundWrites";

type Lease = {exec(statement:string,...args:(string|number|null|ArrayBuffer|Uint8Array)[]):Record<string,unknown>[]};

export function openDatabaseHost(lease:Lease,storage:{transactionSync<T>(body:()=>T):T}){
  return new StorageKitDurableObjectHost({
    exec:(statement,...args)=>lease.exec(statement,...args.map(value=>{
      if(typeof value==='bigint'){
        const integer=Number(value);
        if(!Number.isSafeInteger(integer))throw RangeError("invalid_storage_integer");
        return integer;
      }
      if(ArrayBuffer.isView(value))return new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
      return value;
    }))
  },body=>storage.transactionSync(body));
}

type Plan = {
  source: {revision:string};
  target: {revision:string;receipt:string;size:number};
  statements: Mutation[];
};

/// Applies the compiler-issued plan in the owner transaction, after matching both revisions.
export function applyRevision(storage:Parameters<typeof applyChanges>[0],plan:Plan|undefined,
                              previous:string|null,revision:string,count:number,digest:string){
  if(!plan||plan.source.revision!==previous||plan.target.revision!==revision||
     plan.target.receipt!==digest||plan.target.size!==count) throw Error("collection_target_conflict");
  applyChanges(storage,plan.statements);
}
