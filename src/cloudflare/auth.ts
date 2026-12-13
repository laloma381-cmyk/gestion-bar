import { api, setSession, clearSession } from './client';
export type User = { uid:string; email:string|null; displayName:string|null; emailVerified:boolean; reload:()=>Promise<void>; };
type App = { name?:string };
export function getAuth(app?:App){ return app&&app.name&&app.name!=='default'?{...auth,__secondary:true}:auth; }
export const auth:any = { currentUser:null as User|null, onAuthStateChanged(cb:(u:User|null)=>void){ listeners.add(cb); void api('/api/auth/me').then(r=>{const u=makeUser(r.user);emit(u);}).catch(()=>emit(null)); queueMicrotask(()=>{if(auth.currentUser)cb(auth.currentUser);}); return ()=>listeners.delete(cb); } };
const listeners=new Set<(u:User|null)=>void>();
function emit(u:User|null){auth.currentUser=u;listeners.forEach(fn=>fn(u));}
function makeUser(raw:any):User{return {uid:String(raw.id||raw.uid),email:raw.email||null,displayName:raw.name||raw.displayName||null,emailVerified:!!(raw.email_verified??raw.emailVerified??true),reload:async()=>{const r=await api('/api/auth/me');Object.assign(auth.currentUser||{},makeUser(r.user));}}}
export async function signInWithEmailAndPassword(_a:any,email:string,password:string){const r=await api('/api/auth/login',{email,password});setSession(r.token);const user=makeUser(r.user);emit(user);return {user};}
export async function createUserWithEmailAndPassword(_a:any,email:string,password:string){const r=_a?.__secondary?await api('/api/staff',{email,password,name:email.split('@')[0]}):await api('/api/auth/register',{email,password,name:email.split('@')[0]});if(!_a?.__secondary&&r.token)setSession(r.token);const user=makeUser(r.user);if(!_a?.__secondary)emit(user);return {user};}
export async function signOut(_a?:any){if(_a?.__secondary)return;try{await api('/api/auth/logout',{});}catch{}clearSession();emit(null);}
export async function updateProfile(user:User,profile:{displayName?:string}){if(profile.displayName)user.displayName=profile.displayName;}
export async function sendEmailVerification(_u:User){return;}
export async function sendPasswordResetEmail(_a:any,_email:string){throw new Error('La recuperación por correo todavía no está habilitada. Contacta con la persona responsable.');}
export async function getRedirectResult(_a?:any){return null;}
export class GoogleAuthProvider{}
export async function signInWithPopup(_a?:any,_provider?:any){throw new Error('El acceso con Google se ha desactivado durante la migración. Utiliza correo y contraseña.');}
export async function signInWithRedirect(_a?:any,_provider?:any){throw new Error('El acceso con Google se ha desactivado durante la migración. Utiliza correo y contraseña.');}
export async function deleteUser(_u:User){await api('/api/auth/delete',{});clearSession();emit(null);}
