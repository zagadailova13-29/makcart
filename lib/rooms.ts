import { DEFAULT_DECK } from './deck';
import { env } from 'cloudflare:workers';
import { createTable, publicTable, applyTableAction, readStoredTable, isDeck, TableError, type StoredTable } from './table-model';
import type { RoomState, RoomAction } from './contracts';
type Row={id:string;host_hash:string;guest_token:string;state:string;version:number;expires_at:number};
type Role='host'|'guest';
const lifetime=24*60*60*1000;
export function reply(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});}
function sameOrigin(r:Request){const o=r.headers.get('origin');return(!o||o===new URL(r.url).origin)&&r.headers.get('sec-fetch-site')!=='cross-site';}
function randomHex(n:number){return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');}
async function hash(v:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');}
async function body(r:Request):Promise<Record<string,unknown>|null>{if(Number(r.headers.get('content-length')??0)>32000)return null;const text=await r.text();if(text.length>32000)return null;try{const v=text?JSON.parse(text):{};return v&&typeof v==='object'&&!Array.isArray(v)?v:null;}catch{return null;}}
function expose(row:Row,role:Role,closed=false):RoomState{const state=readStoredTable(row.state,row.id);const table=publicTable(state);return{...table,id:row.id,version:row.version,role,closed,expiresAt:row.expires_at,...(closed?{table:[],deck:[]} : role==='host'?{guestToken:row.guest_token}:{})};}
async function authorize(r:Request,id:string):Promise<{error:Response}|{row:Row;role:Role}>{
 if(!/^[a-f0-9]{24}$/.test(id))return{error:reply({error:'Встреча недоступна. Проверьте ссылку.'},404)};
 const token=r.headers.get('authorization')?.replace(/^Bearer /,'')??'';
 if(!/^[a-f0-9]{64}$/.test(token))return{error:reply({error:'Для входа нужна полная гостевая ссылка.'},403)};
 const row=await env.DB.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first<Row>();
 if(!row)return{error:reply({error:'Встреча завершена или ссылка недействительна.'},404)};
 const digest=await hash(token);const role=digest===row.host_hash?'host':digest===await hash(row.guest_token)?'guest':null;
 if(!role)return{error:reply({error:'Ссылка недействительна.'},403)};
 if(row.expires_at<=Date.now()){await env.DB.prepare('DELETE FROM rooms WHERE id = ? AND expires_at <= ?').bind(id,Date.now()).run();return{error:reply({error:'Срок действия комнаты истёк.'},410)};}
 return{row,role};
}
export async function createRoom(r:Request){
 if(!sameOrigin(r))return reply({error:'Запрос отклонён.'},403);
 const input=await body(r);if(!input||!isDeck(input.deckId??DEFAULT_DECK))return reply({error:'Колода не найдена.'},400);
 let state=createTable((input.deckId??DEFAULT_DECK) as StoredTable['deckId']);
 try{
  if(input.mode!==undefined)state=applyTableAction(state,{action:'mode',mode:input.mode} as RoomAction);
  if(input.showNumbers!==undefined)state=applyTableAction(state,{action:'numbering',value:input.showNumbers} as RoomAction);
  if(input.template!==undefined)state=applyTableAction(state,{action:'template',value:input.template} as RoomAction);
  if(input.initialCards!==undefined){
   if(!Array.isArray(input.initialCards)||input.initialCards.length>Object.keys(state.faces).length)throw new TableError('Некорректный исходный стол.');
   const initialNumbers=new Set<number>();for(const c of input.initialCards){if(!c||!Number.isInteger(c.cardId))throw new TableError('Некорректная карта.');const uid=state.order.find(uid=>state.faces[uid].cardId===c.cardId);if(!uid)throw new TableError('Карты не должны повторяться.');state=applyTableAction(state,{action:'place',uid,x:c.x,y:c.y,faceUp:c.faceUp});if(c.rotation!==undefined){if(![0,90,180,270].includes(c.rotation))throw new TableError('Некорректный поворот.');for(let turn=0;turn<c.rotation;turn+=90)state=applyTableAction(state,{action:'rotate',uid});}if(c.size!==undefined)state=applyTableAction(state,{action:'size',uid,value:c.size});if(c.number!==undefined){if(!Number.isInteger(c.number)||c.number<1||c.number>Object.keys(state.faces).length||initialNumbers.has(c.number))throw new TableError('Некорректная нумерация карт.');initialNumbers.add(c.number);const other=Object.keys(state.faces).find(key=>state.faces[key].number===c.number)!;state.faces[other].number=state.faces[uid].number;state.faces[uid].number=c.number;}}
  }
 }catch(error){if(error instanceof TableError)return reply({error:error.message},error.status);throw error;}
 const id=randomHex(12),hostToken=randomHex(32),guestToken=randomHex(32);
 const row:Row={id,host_hash:await hash(hostToken),guest_token:guestToken,state:JSON.stringify(state),version:0,expires_at:Date.now()+lifetime};
 await env.DB.batch([env.DB.prepare('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires_at < ? LIMIT 100)').bind(Date.now()),env.DB.prepare('INSERT INTO rooms (id,host_hash,guest_token,state,version,expires_at) VALUES (?,?,?,?,?,?)').bind(id,row.host_hash,guestToken,row.state,0,row.expires_at)]);
 return reply({id,hostToken,guestToken,state:expose(row,'host')},201);
}
export async function getRoom(r:Request,id:string){const access=await authorize(r,id);if('error'in access)return access.error;return reply(expose(access.row,access.role));}
export async function updateRoom(r:Request,id:string){
 if(!sameOrigin(r))return reply({error:'Запрос отклонён.'},403);
 if(!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ожидается JSON.'},415);
 const input=await body(r);if(!input||!Number.isSafeInteger(input.version)||typeof input.opId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(input.opId))return reply({error:'Некорректное действие.'},400);
 const access=await authorize(r,id);if('error'in access)return access.error;
 const{row,role}=access;let state=readStoredTable(row.state,id);
 if(state.applied.includes(input.opId))return reply(expose(row,role));
 if(row.version!==input.version)return reply({error:'Стол обновился.',state:expose(row,role)},409);
 try{state=applyTableAction(state,input as unknown as RoomAction,role);}catch(error){if(error instanceof TableError)return reply({error:error.message,state:expose(row,role)},error.status);throw error;}
 if(input.action==='close'){
  const result=await env.DB.prepare('DELETE FROM rooms WHERE id = ? AND version = ?').bind(id,row.version).run();
  if(!result.meta.changes)return reply({error:'Стол изменился. Повторите завершение.'},409);
  row.version++;return reply(expose(row,role,true));
 }
 state.applied=[...state.applied.slice(-63),input.opId];
 const result=await env.DB.prepare('UPDATE rooms SET state = ?,version = version+1 WHERE id = ? AND version = ?').bind(JSON.stringify(state),id,row.version).run();
 if(!result.meta.changes)return reply({error:'Стол изменился. Повторяем действие.'},409);
 row.state=JSON.stringify(state);row.version++;return reply(expose(row,role));
}
export function serverFailure(error:unknown){console.error('Table service failed:',error instanceof Error?error.message:'unknown');return reply({error:'Не удалось связаться со столом. Повторите попытку.'},503);}
