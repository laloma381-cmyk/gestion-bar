const API='https://control-restaurante-api.laloma729.workers.dev';
let token=localStorage.getItem('cr_session')||'';
export function setSession(value:string){token=value;localStorage.setItem('cr_session',value);}
export function clearSession(){token='';localStorage.removeItem('cr_session');}
export function currentSession(){return token;}
export async function api(path:string,body?:any):Promise<any>{const method=body?.method||(body?'POST':'GET');const payload=body?{...body}:undefined;if(payload)delete payload.method;const response=await fetch(API+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(payload?{body:JSON.stringify(payload)}:{})});const data=await response.json().catch(()=>({}));if(!response.ok)throw Object.assign(new Error(data.error||'Error de conexión con el servidor.'),{code:data.code||'api/error',status:response.status});return data;}
