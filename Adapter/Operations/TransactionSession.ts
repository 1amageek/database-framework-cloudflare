import {database} from "./DatabaseOperations";

type Program = {memory:WebAssembly.Memory; _initialize():void; access():number; perform():number};
type Primitives = Record<string,(...values:any[])=>unknown>;
class Checkpoint {
  readonly #value:unknown;
  constructor(value:unknown){this.#value=value}
  static resume(checkpoint:Checkpoint){return checkpoint.#value}
}
const decoder = new TextDecoder("utf-8", {fatal:true});
const conversions:Primitives = {
  checkpoint:(value:unknown)=>new Checkpoint(value), resume:Checkpoint.resume,
  encode: JSON.stringify, decode: JSON.parse, text: String, keys:Object.keys,
  day:(n:number)=>new Date(n).toISOString().slice(0,10),
  date:(s:string)=>Date.parse(s),
  join:(a:string,b:string)=>a+b, trim:(a:string)=>a.trim(),
  before:(a:string,b:string)=>a<b, finite:Number.isFinite, integer:Number.isSafeInteger,
  string:(v:unknown)=>typeof v==="string", list:Array.isArray,
  contains:(values:unknown[],item:unknown)=>values.includes(item),
  hex:(buffer:ArrayBuffer)=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,"0")).join(""),
  bytes:(value:string)=>Uint8Array.from(value.match(/../g)!, pair=>parseInt(pair,16)),
  size:(v:ArrayBuffer)=>v.byteLength, buffer:(value:unknown)=>value instanceof ArrayBuffer,
  base64:(buffer:ArrayBuffer)=>{
    let binary="";
    for(const byte of new Uint8Array(buffer)) binary+=String.fromCharCode(byte);
    return btoa(binary);
  }
};

/** One synchronous request, one arena, and at most one transaction. */
export function transact<T=any>(program:WebAssembly.Module, lease:unknown, input:unknown, services:Primitives={}):T {
  const slots:any[] = [null,undefined,false,true,input];
  function keep(value:unknown) {
    if(value===null)return 0;
    if(value===undefined)return 1;
    if(typeof value==="boolean")return value?3:2;
    return slots.push(value)-1;
  }
  const exports = new WebAssembly.Instance(program,{
    wasi_snapshot_preview1:{random_get:(base:number,size:number)=>{
      crypto.getRandomValues(new Uint8Array(exports.memory.buffer,base,size));
      return 0;
    }},
    session:{
    literal:(base:number,size:number)=>keep(decoder.decode(new Uint8Array(exports.memory.buffer,base,size))),
    number:keep,numeric:(a:number)=>Number(slots[a]),
    equal:(a:number,b:number)=>Number(slots[a]===slots[b]),
    property:(a:number,b:number)=>keep(Object.hasOwn(slots[a]??{},slots[b])?slots[a][slots[b]]:undefined),
    set:(a:number,b:number,v:number)=>{slots[a][slots[b]]=slots[v]},
    object:(list:number)=>keep(list?[]:{}),
    primitive:(key:number,args:number)=>{
      const name=slots[key];
      const source=Object.hasOwn(conversions,name)?conversions:services;
      if(!Object.hasOwn(source,name))throw Error("unknown_host_primitive");
      return keep(source[name]!(...slots[args]));
    },
    execute:(binding:number,args:number,optional:number)=>{
      const name=slots[binding] as keyof typeof database;
      if(!Object.hasOwn(database,name)||!Array.isArray(slots[args]))throw Error("invalid_command");
      const command=database[name];
      try {
        return keep(command(lease as Parameters<typeof command>[0],...slots[args]));
      } catch(error) {
        if(optional && error instanceof Error && /^no such table: (?:main\.)?[a-zA-Z0-9_]+(?:: SQLITE_ERROR)?$/.test(error.message))return 0;
        throw error;
      }
    },
    abort:(reason:number)=>{throw services.failure?.(slots[reason])??Error(slots[reason])},
  }}).exports as unknown as Program;
  exports._initialize();
  const perform=()=>slots[exports.perform()] as T;
  return exports.access()===1 ? (lease as {transactionSync:(body:()=>T)=>T}).transactionSync(perform) : perform();
}
