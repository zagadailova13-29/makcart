import { DEFAULT_DECK, DECKS, getDeck, type DeckId } from './deck';
import type { PublicTable, RoomAction, Mode, Template } from './contracts';
export const TABLE_WIDTH=10000,TABLE_HEIGHT=10000,CARD_WIDTH=154,CARD_HEIGHT=220;
type Position={uid:string;x:number;y:number;faceUp:boolean;z:number;rotation?:number;size?:number};
export type StoredTable={kind:'free-table-v1';deckId:DeckId;mode:Mode;showNumbers:boolean;template:Template;faces:Record<string,{cardId:number;number:number}>;order:string[];table:Position[];applied:string[]};
export class TableError extends Error{constructor(message:string,public status=400){super(message);}}
export function isDeck(value:unknown):value is DeckId{return DECKS.some(d=>d.id===value);}
function randomIndex(bound:number){const limit=Math.floor(0x100000000/bound)*bound;let n:number;do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=limit);return n%bound;}
function shuffled<T>(input:T[]){const result=[...input];for(let i=result.length-1;i>0;i--){const j=randomIndex(i+1);[result[i],result[j]]=[result[j],result[i]];}return result;}
export function createTable(deckId:DeckId=DEFAULT_DECK):StoredTable{
 const faces:StoredTable['faces']={};const order=shuffled(getDeck(deckId).cards).map((card,index)=>{const uid=crypto.randomUUID();faces[uid]={cardId:card.id,number:index+1};return uid;});
 return{kind:'free-table-v1',deckId,mode:'open',showNumbers:true,template:'none',faces,order,table:[],applied:[]};
}
export function publicTable(s:StoredTable):PublicTable{return{deckId:s.deckId,mode:s.mode,showNumbers:s.showNumbers,template:s.template,deck:s.order.map(uid=>({uid,number:s.faces[uid].number,cardId:s.mode==='open'?s.faces[uid].cardId:null})),table:s.table.map(c=>({...c,number:s.faces[c.uid].number,cardId:c.faceUp?s.faces[c.uid].cardId:null}))};}
function point(x:unknown,y:unknown){if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>TABLE_WIDTH-CARD_WIDTH||y>TABLE_HEIGHT-CARD_HEIGHT)throw new TableError('Положение карты выходит за границы стола.');return{x:Math.round(x*100)/100,y:Math.round(y*100)/100};}
export const windowSlots=Array.from({length:4},(_,i)=>({
 left:35+(i%2)*385,top:24+Math.floor(i/2)*430,width:330,height:404
}));
export const windowBottom=windowSlots[3].top+windowSlots[3].height+32;
function freePosition(s:StoredTable,layoutWidth:unknown=800){
 const candidates:{x:number;y:number}[]=[];
 const width=typeof layoutWidth==='number'&&Number.isFinite(layoutWidth)?Math.max(800,Math.min(TABLE_WIDTH,layoutWidth)):800;
 const columns=Math.max(1,Math.floor((width-35-45-CARD_WIDTH)/250)+1);
 const guided=s.template==='window';
 if(guided)for(const slot of windowSlots)candidates.push({x:slot.left+(slot.width-CARD_WIDTH)/2,y:slot.top+148});
 const start=guided?windowBottom+40:60;
 for(let row=0;start+row*330<=TABLE_HEIGHT-CARD_HEIGHT;row++)for(let col=0;col<columns;col++)candidates.push({x:35+col*250,y:start+row*330});
 const p=candidates.find(p=>!s.table.some(c=>{const w=CARD_WIDTH*(c.size??1),h=CARD_HEIGHT*(c.size??1);const rotated=(c.rotation??0)%180!==0;const cw=rotated?h:w,ch=rotated?w:h;return p.x<c.x+cw+12&&p.x+CARD_WIDTH+12>c.x&&p.y<c.y+ch+12&&p.y+CARD_HEIGHT+12>c.y;}));
 if(!p)throw new TableError('На столе не осталось свободного места.');return p;
}
function place(s:StoredTable,uid:string,faceUp:boolean,x?:unknown,y?:unknown,layoutWidth?:number){if(!s.order.includes(uid))throw new TableError('Эта карта уже выложена. Расклад обновлён.',409);const p=x!==undefined||y!==undefined?point(x,y):freePosition(s,layoutWidth);s.order=s.order.filter(id=>id!==uid);s.table.push({uid,...p,faceUp,z:Math.max(0,...s.table.map(c=>c.z))+1});}
export function applyTableAction(source:StoredTable,action:RoomAction,role:'host'|'guest'='host'):StoredTable{
 if(role!=='host'&&['clear','close','deck'].includes(action.action))throw new TableError('Это действие доступно только ведущей.',403);
 let s=structuredClone(source);
 if(action.action==='place'||action.action==='draw'||action.action==='all'){
  if(typeof action.faceUp!=='boolean')throw new TableError('Укажите сторону карты.');
  if(action.action==='place')place(s,action.uid,action.faceUp,action.x,action.y,action.layoutWidth);
  if(action.action==='draw'){if(!s.order.length)throw new TableError('Все карты уже на столе.');place(s,s.order[randomIndex(s.order.length)],action.faceUp,action.x,action.y,action.layoutWidth);}
  if(action.action==='all')for(const uid of [...s.order]){const p=freePosition(s,action.layoutWidth);place(s,uid,action.faceUp,p.x,p.y);}
 }else if(action.action==='move'||action.action==='face'||action.action==='return'||action.action==='rotate'||action.action==='size'){
  const c=s.table.find(c=>c.uid===action.uid);if(!c)throw new TableError('Карта уже возвращена в колоду.',409);
  if(action.action==='move')Object.assign(c,point(action.x,action.y),{z:Math.max(0,...s.table.map(c=>c.z))+1});
  if(action.action==='face'){if(typeof action.faceUp!=='boolean')throw new TableError('Укажите сторону карты.');c.faceUp=action.faceUp;}
  if(action.action==='rotate')c.rotation=((c.rotation??0)+90)%360;
  if(action.action==='size'){if(typeof action.value!=='number'||!Number.isFinite(action.value)||action.value<.5||action.value>3)throw new TableError('Неизвестный размер карты.');c.size=Math.round(action.value*100)/100;}
  if(action.action==='return'){s.table=s.table.filter(c=>c.uid!==action.uid);s.order.push(action.uid);}
 }else if(action.action==='mode'){if(!['open','closed'].includes(action.mode))throw new TableError('Неизвестный режим колоды.');s.mode=action.mode;
 }else if(action.action==='numbering'){if(typeof action.value!=='boolean')throw new TableError('Неизвестная нумерация.');s.showNumbers=action.value;
 }else if(action.action==='template'){if(!['none','window'].includes(action.value))throw new TableError('Неизвестный шаблон.');s.template=action.value;
 }else if(action.action==='shuffle')s.order=shuffled(s.order);
 else if(action.action==='clear'){s.order.push(...s.table.sort((a,b)=>a.z-b.z).map(c=>c.uid));s.table=[];}
 else if(action.action==='deck'){if(!isDeck(action.deckId))throw new TableError('Колода не найдена.');s=createTable(action.deckId);}
 else if(action.action!=='close')throw new TableError('Неизвестное действие.');
 return s;
}
export function readStoredTable(raw:string,roomId:string):StoredTable{
 const old=JSON.parse(raw);if(old.kind==='free-table-v1')return old;
 const s:StoredTable={kind:'free-table-v1',deckId:'resources',mode:'closed',showNumbers:true,template:'window',faces:{},order:[],table:[],applied:[]};
 (Array.isArray(old.order)?old.order:[]).forEach((id:number,index:number)=>{const uid=`legacy-${roomId}-${index}`;s.faces[uid]={cardId:id,number:index+1};s.order.push(uid);});
 (old.slots??[]).forEach((slot:{cardId:number|null;status:string},index:number)=>{if(slot.status!=='selected'||slot.cardId===null)return;const uid=s.order.find(uid=>s.faces[uid].cardId===slot.cardId);if(uid)place(s,uid,true,440+(index%2)*360,140+Math.floor(index/2)*360);});return s;
}
