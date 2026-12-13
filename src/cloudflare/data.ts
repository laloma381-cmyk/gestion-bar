import { api } from './client';
type Ref={kind:'collection'|'doc';path:string;id?:string;parent?:string};
type Snap={id:string;exists:()=>boolean;data:()=>any;docs:any[];size:number;empty:boolean};
const stamp=()=>({__serverTimestamp:true});
export function collection(_db:any,path:string):Ref{return {kind:'collection',path};}
export function doc(parent:any,path?:string,id?:string):Ref{if(parent?.kind==='collection'){return {kind:'doc',path:parent.path,id:path||crypto.randomUUID(),parent:parent.path};}return {kind:'doc',path:path||'',id:id||path||crypto.randomUUID()};}
export function where(field:string,op:string,value:any){return {field,op,value};}
export function query(ref:Ref,...filters:any[]){return {...ref,filters};}
export function serverTimestamp(){return stamp();}
const dateify=(v:any):any=>{if(Array.isArray(v))return v.map(dateify);if(v&&typeof v==='object'){if(v.__serverTimestamp)return new Date().toISOString();const out:any={};for(const [k,x] of Object.entries(v))out[k]=dateify(x);return out;}return v;};
const snapDoc=(id:string,data:any)=>({id,exists:()=>data!==null&&data!==undefined,data:()=>data||{}});
function snapList(rows:any[]):Snap{const docs=rows.map(x=>snapDoc(String(x.id||x.uid),x));return {id:'',exists:()=>docs.length>0,data:()=>undefined,docs,size:docs.length,empty:!docs.length};}
export async function getDoc(ref:Ref){try{const data=await api('/api/'+ref.path+'/'+ref.id);return snapDoc(ref.id!,data?.item??data??null);}catch(e){if((e as any)?.status===404)return snapDoc(ref.id!,null);throw e;}}
export async function getDocs(ref:Ref){let rows=(await api('/api/'+ref.path)).items||[];for(const f of (ref as any).filters||[])rows=rows.filter((x:any)=>f.op==='=='?x[f.field]===f.value:f.op==='in'?f.value.includes(x[f.field]):true);return snapList(rows);}
export function onSnapshot(ref:Ref,next:(s:Snap)=>void,error?:(e:any)=>void){let active=true;const load=async()=>{try{if(!active)return;if(ref.kind==='doc'){const s=await getDoc(ref);next({...s,docs:[],size:s.exists()?1:0,empty:!s.exists()});}else next(await getDocs(ref));}catch(e){error?.(e);}};void load();const timer=setInterval(()=>void load(),4000);return ()=>{active=false;clearInterval(timer);};}
export async function setDoc(ref:Ref,data:any,options?:{merge?:boolean}){await api('/api/'+ref.path+'/'+ref.id,{method:options?.merge?'PATCH':'PUT',...(options?.merge?{patch:dateify(data)}:{item:dateify(data)})});}
export async function deleteDoc(ref:Ref){await api('/api/'+ref.path+'/'+ref.id,{method:'DELETE'});}
export function writeBatch(_db?:any){const ops:any[]=[];return {set:(r:Ref,d:any)=>ops.push({method:'PUT',path:r.path,id:r.id,item:dateify(d)}),update:(r:Ref,d:any)=>ops.push({method:'PATCH',path:r.path,id:r.id,patch:dateify(d)}),delete:(r:Ref)=>ops.push({method:'DELETE',path:r.path,id:r.id}),commit:()=>api('/api/batch',{operations:ops})};}
export async function runTransaction(_db:any,fn:(t:any)=>Promise<any>){const ops:any[]=[];const tx={get:getDoc,set:(r:Ref,d:any)=>ops.push({method:'PUT',path:r.path,id:r.id,item:dateify(d)}),update:(r:Ref,d:any)=>ops.push({method:'PATCH',path:r.path,id:r.id,patch:dateify(d)}),delete:(r:Ref)=>ops.push({method:'DELETE',path:r.path,id:r.id})};const result=await fn(tx);if(ops.length)await api('/api/batch',{operations:ops});return result;}
