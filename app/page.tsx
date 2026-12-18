'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type PointerEvent as RPointer,type ReactNode} from 'react';
import guides from '@/lib/deck-guides.json';
import {BookOpen,ChevronLeft,ChevronRight,Copy,UsersRound,LogOut,Maximize,Minimize,Shuffle,Eye,EyeOff,Hash,Dices,Layers,Trash2,ChevronUp,ChevronDown,RotateCw,ZoomIn,Undo2,X,Check,Wifi,WifiOff,LayoutGrid,Info,LoaderCircle,Scaling} from 'lucide-react';
import {DECK,DECKS,getDeck,SPREADS,type DeckId} from '@/lib/deck';
import {createTable,publicTable,applyTableAction,windowSlots,windowBottom,TABLE_WIDTH,TABLE_HEIGHT,CARD_WIDTH,CARD_HEIGHT,type StoredTable} from '@/lib/table-model';
import {resizeFromPointer} from '@/lib/card-resize';
import type {RoomState,RoomAction,PlacedCard} from '@/lib/contracts';

type Access={id:string;token:string};
type Drag={uid:string;source:'deck'|'table';startX:number;startY:number;offsetX:number;offsetY:number;moving:boolean;clientX:number;clientY:number;x:number;y:number};
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
function stored(key:string){try{return sessionStorage.getItem(key);}catch{return null;}}
function save(key:string,value:string){try{sessionStorage.setItem(key,value);return true;}catch{return false;}}
function Face({id,deckId,full=false}:{id:number|null;deckId:DeckId;full?:boolean}){
 const card=id===null?null:(getDeck(deckId).cards.find(c=>c.id===id)??(deckId==='resources'?DECK.find(c=>c.id===id):undefined));
 if(card&&'text' in card&&deckId==='home')return <span lang="ru" className={`phrase-card voice-card home-card${full?' phrase-card-full':''}`}><span>{String(card.text)}</span></span>;
 if(card&&'text' in card)return <span className={`phrase-card${deckId==='dialogue'?' voice-card dialogue-card':deckId==='voice'?' voice-card':''}${full?' phrase-card-full':''}`} style={deckId==="voice"||deckId==="dialogue"?{backgroundImage:"url("+card.image+")"}:undefined}><span>{String(card.text)}</span></span>;
 const illustratedTitle=deckId==='worlds'||deckId==='boundaries'||deckId==='energy';
 if(card&&(deckId==='archetypes'||deckId==='palette'||illustratedTitle))return <span className={`titled-card${illustratedTitle?' boundary-card':''}${full?' titled-card-full':''}`}><img src={full?card.image:card.thumbnail} alt={card.title} draggable={false}/><span className="card-name">{card.title}</span></span>;
 if(card)return <img src={full?card.image:card.thumbnail} alt="Метафорический образ" draggable={false}/>;
 return <span className="card-back-art" aria-label="Рубашка карты"><span className="card-back-line"/><img src="/brand/anyma-emblem.webp" alt="" draggable={false}/></span>;
}
function DeckGuide({id,close}:{id:DeckId;close:()=>void}){
 const deck=getDeck(id);
 const guide=guides[deck.id as keyof typeof guides];
 const count=deck.cards.length;
 const unit=count%100>=11&&count%100<=14?'карт':count%10===1?'карта':[2,3,4].includes(count%10)?'карты':'карт';
 const cover=deck.cards[id==='fear'?56:0];
 return <Dialog title={'О колоде «'+deck.title+'»'} close={close} heading={
  <div className="guide-heading">
   {'text' in cover?<span className="guide-book"><BookOpen size={28}/></span>:<img alt="" src={cover.thumbnail}/>}
   <div><small>ANYMA · {count} {unit}</small><h2>{deck.title}</h2></div>
  </div>
 }>
  <div className="deck-guide">
   <h3>Для какой работы</h3>
   <p>{guide.purpose}</p>
   <section><h3>С чего начать</h3>{guide.questions.map(q=><p key={q}>{q}</p>)}</section>
   <h3>Техники работы</h3>
   {guide.techniques.map(t=><details key={t.name}>
    <summary>{t.name}<ChevronDown aria-hidden size={18}/></summary>
    <ol>{t.steps.map(step=><li key={step}>{step}</li>)}</ol>
   </details>)}
   <button className="table-primary" onClick={close}>Вернуться к картам</button>
  </div>
 </Dialog>;
}

function Dialog({title,children,close,heading}:{heading?:ReactNode;title:string;children:ReactNode;close:()=>void}){
 const ref=useRef<HTMLDivElement>(null),closeRef=useRef(close);closeRef.current=close;
 useEffect(()=>{const prior=document.activeElement as HTMLElement|null;ref.current?.querySelector<HTMLButtonElement>('button')?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current();if(e.key==='Tab'){const els=Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a,input,[tabindex="0"]')??[]);if(!els.length)return;const first=els[0],last=els[els.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);prior?.focus();};},[]);
 return <div className="modal-shade" onClick={e=>{if(e.target===e.currentTarget)close();}}><div className="table-dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}><header>{heading??<h2>{title}</h2>}<button className="icon-btn" onClick={close} aria-label="Закрыть окно"><X size={21}/></button></header>{children}</div></div>;
}

function CardViewer({cards,uid,deckId,numbers,change,close}:{
 cards:PlacedCard[];uid:string;deckId:DeckId;numbers:boolean;change:(uid:string)=>void;close:()=>void
}){
 const index=cards.findIndex(c=>c.uid===uid),card=cards[index];
 const touch=useRef<{x:number;y:number}|null>(null);
 const step=useCallback((delta:number)=>{
  if(cards.length>1)change(cards[(index+delta+cards.length)%cards.length].uid);
 },[cards,index,change]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();step(e.key==='ArrowLeft'?-1:1);
  };
  document.addEventListener('keydown',key);
  return()=>document.removeEventListener('keydown',key);
 },[step]);
 return <Dialog title={numbers?`Карта ${card.number}`:'Крупный просмотр'} close={close}>
  <div className="large-card" onTouchStart={e=>{
   const t=e.touches[0];touch.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
  }} onTouchCancel={()=>{touch.current=null;}} onTouchEnd={e=>{
   const start=touch.current;touch.current=null;if(!start)return;
   const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
   if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
  }}><Face key={uid} id={card.cardId} deckId={deckId} full/></div>
  {cards.length>1?<div className="viewer-nav">
   <button className="icon-btn" aria-label="Предыдущая карта" onClick={()=>step(-1)}><ChevronLeft/></button>
   <span role="status" aria-atomic="true">{index+1} из {cards.length}</span>
   <button className="icon-btn" aria-label="Следующая карта" onClick={()=>step(1)}><ChevronRight/></button>
  </div>:null}
  <p className="local-view-note">Крупный просмотр виден только вам.</p>
 </Dialog>;
}

export default function TablePage(){
 const [demo,setDemo]=useState<StoredTable|null>(null),demoRef=useRef<StoredTable|null>(null);
 const [access,setAccess]=useState<Access|null>(null),accessRef=useRef<Access|null>(null);
 const [room,setRoom]=useState<RoomState|null>(null),roomRef=useRef<RoomState|null>(null);
 const [connection,setConnection]=useState<'demo'|'loading'|'online'|'offline'|'ended'>('demo');
 const [message,setMessage]=useState(''),[creating,setCreating]=useState(false),[pendingOps,setPendingOps]=useState(0);
 const [selected,setSelected]=useState<string|null>(null),[pendingCard,setPendingCard]=useState<string|null>(null),[focus,setFocus]=useState<string|null>(null);
 const [about,setAbout]=useState(false);
 const [sharing,setSharing]=useState(false),[copied,setCopied]=useState(false),[info,setInfo]=useState(false),[collapsed,setCollapsed]=useState(false);
 const [stageWidth,setStageWidth]=useState(800),[stageHeight,setStageHeight]=useState(350);
 const [zoom,setZoom]=useState(1),[mobile,setMobile]=useState(false),[fullscreen,setFullscreen]=useState(false),[drag,setDrag]=useState<Drag|null>(null);
 const stageRef=useRef<HTMLDivElement>(null),stripRef=useRef<HTMLDivElement>(null),toolsRef=useRef<HTMLDivElement>(null),dragRef=useRef<Drag|null>(null),pointerType=useRef('mouse'),ignoreClick=useRef(false);
 const [resizing,setResizing]=useState<{uid:string;size:number}|null>(null);
 const resizeRef=useRef<{uid:string;startX:number;startY:number;startSize:number;size:number;scale:number;maxSize:number;lastSent:number;busy:boolean;epoch:number}|null>(null);
 const terminal=useRef(false);
 const mounted=useRef(false),epoch=useRef(0),controllers=useRef(new Set<AbortController>()),queue=useRef(Promise.resolve()),moveBusy=useRef(false),lastMove=useRef(0),centerOnZoom=useRef<{x:number;y:number}|null>(null),initializedStage=useRef(false);
 const current:RoomState|null=access?room:demo?{...publicTable(demo),id:'demo',version:0,role:'host',closed:false,expiresAt:0}:null;
 const currentRef=useRef(current);currentRef.current=current;
 const worldWidth=Math.max(800,stageWidth/(Math.min(1,stageWidth/800)*zoom),...(current?.table.map(c=>c.x+CARD_WIDTH*(c.size??1)+45)??[]));
 const baseScale=Math.min(1,stageWidth/800);
 const scale=baseScale*zoom;const scaleRef=useRef(scale);scaleRef.current=scale;
 const worldHeight=Math.max(stageHeight/scale,current?.template==='window'?windowBottom:0,...(current?.table.map(c=>c.y+CARD_HEIGHT*(c.size??1)+70)??[350]));
 const host=!access||room?.role==='host',ended=connection==='ended'||Boolean(room?.closed),usable=Boolean(current)&&!ended&&!creating;
 const chosen=current?.table.find(c=>c.uid===selected),focused=current?.table.find(c=>c.uid===focus);
 const invite=room?.role==='host'&&room.guestToken&&typeof window!=='undefined'?`${window.location.origin}/#${new URLSearchParams({room:room.id,key:room.guestToken})}`:'';

 const api=useCallback(async(path:string,init:RequestInit={})=>{
  const controller=new AbortController();controllers.current.add(controller);const timeout=window.setTimeout(()=>controller.abort(),10000);
  try{const response=await fetch(path,{...init,cache:'no-store',signal:controller.signal});const text=await response.text();let data:Record<string,unknown>={};try{data=JSON.parse(text);}catch{}return{status:response.status,data};}
  finally{window.clearTimeout(timeout);controllers.current.delete(controller);}
 },[]);
 const accept=useCallback((next:RoomState,target:Access)=>{
  if(!mounted.current||accessRef.current?.id!==target.id||accessRef.current.token!==target.token)return;
  if(roomRef.current&&roomRef.current.id===next.id&&roomRef.current.version>next.version)return;
  terminal.current=next.closed;roomRef.current=next;setRoom(next);setConnection(next.closed?'ended':'online');
  if(next.closed){setSelected(null);setPendingCard(null);setFocus(null);setSharing(false);}
 },[]);
 const refresh=useCallback(async(target:Access)=>{
  const r=await api(`/api/rooms/${target.id}`,{headers:{Authorization:`Bearer ${target.token}`}});
  if(accessRef.current?.id!==target.id||accessRef.current.token!==target.token)return;
  if(r.status===200)accept(r.data as unknown as RoomState,target);
  else if([401,403,404,410].includes(r.status)){terminal.current=true;roomRef.current=null;setRoom(null);setConnection('ended');setSelected(null);setPendingCard(null);setFocus(null);setMessage(String(r.data.error??'Встреча завершена.'));}
  else throw new Error(String(r.data.error??'Связь со столом временно прервалась.'));
 },[accept,api]);
 useEffect(()=>{
  mounted.current=true;const d=createTable();demoRef.current=d;setDemo(d);
  const read=()=>{terminal.current=false;epoch.current++;controllers.current.forEach(c=>c.abort());roomRef.current=null;setRoom(null);setSelected(null);setPendingCard(null);setFocus(null);setSharing(false);resizeRef.current=null;setResizing(null);initializedStage.current=false;
   const p=new URLSearchParams(location.hash.slice(1)),id=p.get('room'),incoming=p.get('key');
   if(!id){accessRef.current=null;setAccess(null);setConnection('demo');setMessage('');return;}
   if(incoming&&save(`room-guest-${id}`,incoming)){p.delete('key');history.replaceState(null,'',`${location.pathname}${location.search}#${p}`);}
   const token=stored(`room-host-${id}`)||incoming||stored(`room-guest-${id}`)||'';const next={id,token};accessRef.current=next;setAccess(next);setConnection(token?'loading':'ended');setMessage(token?'':'Для входа нужна полная гостевая ссылка.');
  };read();window.addEventListener('hashchange',read);
  const media=window.matchMedia('(max-width:700px)'),resize=()=>setMobile(media.matches);resize();media.addEventListener('change',resize);
  const fs=()=>setFullscreen(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',fs);
  return()=>{mounted.current=false;controllers.current.forEach(c=>c.abort());window.removeEventListener('hashchange',read);media.removeEventListener('change',resize);document.removeEventListener('fullscreenchange',fs);};
 },[]);
 useEffect(()=>{if(!access?.token)return;let stopped=false,timer:number;const poll=async()=>{if(stopped||terminal.current||roomRef.current?.closed)return;try{await refresh(access);}catch{if(!stopped&&mounted.current&&!terminal.current)setConnection('offline');}if(!stopped&&!terminal.current)timer=window.setTimeout(poll,document.visibilityState==='visible'?600:1200);};void poll();const visible=()=>{if(document.visibilityState==='visible'&&!terminal.current)void refresh(access).catch(()=>setConnection('offline'));};document.addEventListener('visibilitychange',visible);return()=>{stopped=true;window.clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};},[access,refresh]);
 useEffect(()=>{if(!current)return;if(selected&&!current.table.some(c=>c.uid===selected))setSelected(null);if(focus&&!current.table.some(c=>c.uid===focus))setFocus(null);if(pendingCard&&!current.deck.some(c=>c.uid===pendingCard))setPendingCard(null);},[current,selected,focus,pendingCard]);
 useEffect(()=>{if(!selected)return;const timer=requestAnimationFrame(()=>{const el=stageRef.current?.querySelector<HTMLElement>(`[data-card-uid="${selected}"]`);el?.scrollIntoView({block:'nearest',inline:'nearest'});});return()=>cancelAnimationFrame(timer);},[selected]);
 useEffect(()=>{if(!copied)return;const t=window.setTimeout(()=>setCopied(false),2500);return()=>window.clearTimeout(t);},[copied]);
 useLayoutEffect(()=>{const el=stageRef.current;if(!el)return;const measure=()=>{setStageWidth(el.clientWidth);setStageHeight(el.clientHeight);};measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[]);
 useLayoutEffect(()=>{const el=stageRef.current;if(!el||!current)return;if(centerOnZoom.current){el.scrollLeft=centerOnZoom.current.x*scale-el.clientWidth/2;el.scrollTop=centerOnZoom.current.y*scale-el.clientHeight/2;centerOnZoom.current=null;}else if(!initializedStage.current){el.scrollLeft=0;el.scrollTop=0;initializedStage.current=true;}},[scale,Boolean(current),collapsed]);
 useEffect(()=>{
  const elements=[stripRef.current,toolsRef.current];
  const wheel=(e:WheelEvent)=>{
   const el=e.currentTarget as HTMLElement;
   if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||el.scrollWidth<=el.clientWidth)return;
   e.preventDefault();el.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);
  };
  elements.forEach(el=>el?.addEventListener('wheel',wheel,{passive:false}));
  return()=>elements.forEach(el=>el?.removeEventListener('wheel',wheel));
 },[collapsed]);
 useLayoutEffect(()=>{if(stripRef.current)stripRef.current.scrollLeft=0;},[current?.deckId]);

 const perform=useCallback((action:RoomAction):Promise<void>=>{
  if(action.action==='place'||action.action==='draw'||action.action==='all')action={...action,layoutWidth:stageRef.current?stageRef.current.clientWidth/scaleRef.current:800};
  const target=accessRef.current;
  if(!target){try{if(!demoRef.current)return Promise.resolve();const next=applyTableAction(demoRef.current,action);demoRef.current=next;setDemo(next);setMessage('');}catch(error){setMessage(error instanceof Error?error.message:'Действие недоступно.');}return Promise.resolve();}
  const operationEpoch=epoch.current,opId=crypto.randomUUID();setPendingOps(n=>n+1);
  const run=async()=>{if(operationEpoch!==epoch.current)return;
   for(let retry=0;retry<4;retry++){
    if(accessRef.current?.id!==target.id||!roomRef.current||roomRef.current.closed)return;
    const r=await api(`/api/rooms/${target.id}`,{method:'PATCH',headers:{Authorization:`Bearer ${target.token}`,'Content-Type':'application/json'},body:JSON.stringify({...action,opId,version:roomRef.current.version})});
    if(operationEpoch!==epoch.current)return;
    if(r.status===200){accept(r.data as unknown as RoomState,target);setMessage('');return;}
    if(r.status===409){if(r.data.state)accept(r.data.state as unknown as RoomState,target);else await refresh(target);continue;}
    if([401,404,410].includes(r.status))await refresh(target);
    throw new Error(String(r.data.error??'Действие недоступно.'));
   }throw new Error('Стол активно меняется. Повторите действие.');
  };
  const task=queue.current.catch(()=>{}).then(run).catch(error=>{if(mounted.current&&operationEpoch===epoch.current){setMessage(error instanceof Error?error.message:'Не удалось обновить стол.');if(error instanceof DOMException||String(error).includes('fetch'))setConnection('offline');}}).finally(()=>{if(mounted.current)setPendingOps(n=>Math.max(0,n-1));});queue.current=task;return task;
 },[accept,api,refresh]);
 const leave=()=>{terminal.current=false;epoch.current++;controllers.current.forEach(c=>c.abort());accessRef.current=null;roomRef.current=null;setAccess(null);setRoom(null);setConnection('demo');setSelected(null);setPendingCard(null);setFocus(null);setSharing(false);setMessage('');const d=createTable();demoRef.current=d;setDemo(d);initializedStage.current=false;history.replaceState(null,'',location.pathname);};
 const start=async()=>{
  if(creating||accessRef.current||!demoRef.current)return;const startingEpoch=epoch.current;setCreating(true);setMessage('');
  const d=demoRef.current;
  try{const r=await api('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({deckId:d.deckId,mode:d.mode,showNumbers:d.showNumbers,template:d.template,initialCards:d.table.map(c=>({...c,cardId:d.faces[c.uid].cardId,number:d.faces[c.uid].number}))})});if(startingEpoch!==epoch.current||!mounted.current)return;if(r.status!==201)throw new Error(String(r.data.error??'Не удалось начать сеанс.'));
   const id=String(r.data.id),token=String(r.data.hostToken);if(!save(`room-host-${id}`,token))setMessage('Оставьте эту вкладку открытой: браузер не сохранил доступ ведущей.');const target={id,token};accessRef.current=target;roomRef.current=null;setAccess(target);accept(r.data.state as unknown as RoomState,target);history.replaceState(null,'',`${location.pathname}#room=${id}`);setSelected(null);setPendingCard(null);setSharing(true);
  }catch(error){setMessage(error instanceof Error?error.message:'Не удалось начать сеанс.');}finally{setCreating(false);}
 };
 const copy=async()=>{setSharing(true);if(!invite)return;try{await navigator.clipboard.writeText(invite);setCopied(true);}catch{setCopied(false);}};
 const finish=()=>{if(host&&access&&window.confirm('Завершить сеанс? Гостевая ссылка перестанет работать, расклад будет удалён.'))void perform({action:'close'});};
 const clear=()=>{if(host){setSelected(null);setPendingCard(null);void perform({action:'clear'});}};
 const [pendingDeck,setPendingDeck]=useState<DeckId|null>(null);
 const changeDeck=(id:DeckId,confirmed=false)=>{
  setPendingDeck(null);
  if(!host||!usable||!current||id===current.deckId)return;
  if(current.table.length&&!confirmed){setPendingDeck(id);return;}
  setSelected(null);setPendingCard(null);setFocus(null);
  void perform({action:'deck',deckId:id});
 };
 const changeZoom=(value:number)=>{const el=stageRef.current;if(el)centerOnZoom.current={x:(el.scrollLeft+el.clientWidth/2)/scale,y:(el.scrollTop+el.clientHeight/2)/scale};setZoom(clamp(value,.4,1.8));};
 const toggleFullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{setMessage('В этом браузере полноэкранный режим недоступен.');}};
 const locationOnTable=(clientX:number,clientY:number,offsetX=CARD_WIDTH/2,offsetY=CARD_HEIGHT/2)=>{const el=stageRef.current;if(!el)return null;const r=el.getBoundingClientRect();if(clientX<r.left||clientX>r.right||clientY<r.top||clientY>r.bottom)return null;return{x:clamp((clientX-r.left+el.scrollLeft)/scaleRef.current-offsetX,0,TABLE_WIDTH-CARD_WIDTH),y:clamp((clientY-r.top+el.scrollTop)/scaleRef.current-offsetY,0,TABLE_HEIGHT-CARD_HEIGHT)};};
 const beginDrag=(event:RPointer<HTMLButtonElement>,source:'deck'|'table',uid:string)=>{
  if(!usable||event.button!==0)return;pointerType.current=event.pointerType;const card=currentRef.current?.table.find(c=>c.uid===uid),p=locationOnTable(event.clientX,event.clientY,0,0);
  dragRef.current={uid,source,startX:event.clientX,startY:event.clientY,clientX:event.clientX,clientY:event.clientY,offsetX:source==='table'&&card&&p?p.x-card.x:CARD_WIDTH/2,offsetY:source==='table'&&card&&p?p.y-card.y:CARD_HEIGHT/2,moving:false,x:card?.x??0,y:card?.y??0};event.currentTarget.setPointerCapture(event.pointerId);
 };
 const moving=(event:RPointer<HTMLButtonElement>)=>{const d=dragRef.current;if(!d)return;const dx=event.clientX-d.startX,dy=event.clientY-d.startY;if(!d.moving&&Math.hypot(dx,dy)<8)return;if(d.source==='deck'&&event.pointerType==='touch'&&Math.abs(dx)>Math.abs(dy)&&!d.moving)return;
  d.moving=true;d.clientX=event.clientX;d.clientY=event.clientY;const p=locationOnTable(event.clientX,event.clientY,d.offsetX,d.offsetY);if(p){d.x=p.x;d.y=p.y;}setDrag({...d});
  if(d.source==='table'&&p&&Date.now()-lastMove.current>180&&!moveBusy.current){lastMove.current=Date.now();moveBusy.current=true;void perform({action:'move',uid:d.uid,...p}).finally(()=>{moveBusy.current=false;});}
 };
 const endDrag=(event:RPointer<HTMLButtonElement>)=>{const d=dragRef.current;dragRef.current=null;if(!d)return;if(d.moving){ignoreClick.current=true;const p=locationOnTable(event.clientX,event.clientY,d.offsetX,d.offsetY);if(p){if(d.source==='deck')void perform({action:'place',uid:d.uid,...p,faceUp:currentRef.current?.mode==='open'}).then(()=>setSelected(d.uid));else void perform({action:'move',uid:d.uid,...p});setSelected(d.uid);setPendingCard(null);}setDrag(null);window.setTimeout(()=>{ignoreClick.current=false;},0);}try{event.currentTarget.releasePointerCapture(event.pointerId);}catch{}};
 const cardClick=(uid:string,source:'deck'|'table',keyboard=false)=>{if(ignoreClick.current||!usable)return;if(source==='table'){setSelected(uid);setPendingCard(null);}else{void perform({action:'place',uid,faceUp:current?.mode==='open'}).then(()=>setSelected(uid));}};
 const placePending=(e:React.MouseEvent<HTMLDivElement>)=>{if(!pendingCard||!usable||(e.target as Element).closest('button'))return;const p=locationOnTable(e.clientX,e.clientY);if(p){const uid=pendingCard;setPendingCard(null);setSelected(uid);void perform({action:'place',uid,...p,faceUp:current?.mode==='open'}).then(()=>setSelected(uid));}};
 const beginResize=(e:RPointer<HTMLButtonElement>,card:PlacedCard)=>{
  if(!usable||e.button!==0)return;e.preventDefault();e.stopPropagation();
  const maxSize=Math.max(.5,Math.min(3,(worldWidth-card.x-24)/CARD_WIDTH));
  resizeRef.current={uid:card.uid,startX:e.clientX,startY:e.clientY,startSize:card.size??1,size:card.size??1,scale:scaleRef.current,maxSize,lastSent:0,busy:false,epoch:epoch.current};
  setResizing({uid:card.uid,size:card.size??1});e.currentTarget.setPointerCapture(e.pointerId);
 };
 const moveResize=(e:RPointer<HTMLButtonElement>)=>{
  const r=resizeRef.current;if(!r||r.epoch!==epoch.current)return;e.preventDefault();e.stopPropagation();
  r.size=resizeFromPointer(r.startSize,e.clientX-r.startX,e.clientY-r.startY,r.scale,r.maxSize);setResizing({uid:r.uid,size:r.size});
  if(Date.now()-r.lastSent>160&&!r.busy){r.lastSent=Date.now();r.busy=true;void perform({action:'size',uid:r.uid,value:r.size}).finally(()=>{r.busy=false;});}
 };
 const endResize=(e:RPointer<HTMLButtonElement>,cancel=false)=>{
  const r=resizeRef.current;if(!r)return;if(!cancel)moveResize(e);resizeRef.current=null;e.stopPropagation();
  try{e.currentTarget.releasePointerCapture(e.pointerId);}catch{}
  if(r.epoch===epoch.current)void perform({action:'size',uid:r.uid,value:r.size}).finally(()=>{if(!resizeRef.current)setResizing(null);});else setResizing(null);
 };
 const resizeKey=(e:React.KeyboardEvent<HTMLButtonElement>,card:PlacedCard)=>{
  const direction=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
  if(!direction&&e.key!=='Home')return;e.preventDefault();e.stopPropagation();
  const value=e.key==='Home'?1:Math.max(.5,Math.min(3,(card.size??1)+direction*.1));void perform({action:'size',uid:card.uid,value});
 };
 const status=connection==='demo'?'Личный стол':connection==='loading'?'Подключение…':connection==='offline'?'Переподключение…':connection==='ended'?'Сеанс завершён':pendingOps?'Синхронизация…':'Подключено';

 return <div className="table-app">
  <header className="app-topbar"><div className="table-brand" aria-label="ANYMA"><img src="/brand/anyma-emblem.webp" alt="" width={42} height={42}/><span>ANYMA</span></div><label className="deck-select"><span className="sr-only">Выбор колоды</span><select value={current?.deckId??'resources'} onChange={e=>changeDeck(e.target.value as DeckId)} disabled={!host||!usable}>{DECKS.map(d=><option value={d.id} key={d.id}>{d.title} · {d.cards.length}</option>)}</select><ChevronDown size={15}/></label>
  <button className="top-btn guide-trigger" title="О колоде" aria-label="О колоде" aria-haspopup="dialog" disabled={!usable} onClick={()=>setAbout(true)}><BookOpen size={18}/><span>О колоде</span></button>
  <div className={`connection connection-${connection}`} role="status" aria-label={status}>{connection==='offline'?<WifiOff size={15}/>:connection==='loading'||pendingOps?<LoaderCircle className="spin" size={15}/>:<Wifi size={15}/>}<span>{status}</span></div><div className="session-buttons">{host?<><button className="top-btn start-btn" onClick={()=>void start()} disabled={Boolean(access)||creating||!current} title="Начать сеанс" aria-label="Начать сеанс"><UsersRound size={17}/><span className="button-label">{creating?'Создаём…':'Начать сеанс'}</span></button><button className="top-btn" onClick={()=>void copy()} disabled={!invite||ended} title="Скопировать ссылку" aria-label="Скопировать ссылку"><Copy size={17}/><span className="button-label">Скопировать ссылку</span></button><button className="top-btn finish-btn" onClick={finish} disabled={!access||ended} title="Завершить" aria-label="Завершить"><LogOut size={17}/><span className="button-label">Завершить</span></button></>:<span className="guest-label">Клиент</span>}<button className="top-btn icon-only" onClick={()=>void toggleFullscreen()} title="Полноэкранный режим" aria-label="Полноэкранный режим">{fullscreen?<Minimize size={19}/>:<Maximize size={19}/>}</button><button className="top-btn icon-only" onClick={()=>setInfo(true)} title="Как работать со столом" aria-label="Как работать со столом"><Info size={18}/></button></div></header>
  <section className="stage-wrap" aria-label="Общий стол">
   <div className="table-viewport" ref={stageRef} onClick={placePending} data-testid="table-viewport"><div className="world-extent" style={{width:worldWidth*scale,height:worldHeight*scale}}><div className="table-world" style={{width:worldWidth,height:worldHeight,transform:`scale(${scale})`}} data-testid="table-world">
    {current?.template==='window'?<div className="window-guides" aria-label="Шаблон 2 на 2">{SPREADS.window.slots.map((slot,i)=><div key={slot.label} style={windowSlots[i]}><span>{slot.label}</span><small>{slot.mode==='open'?'Открытый выбор':'Выбор вслепую'}</small></div>)}</div>:null}
    {current?.table.map(card=>{const at=drag?.source==='table'&&drag.uid===card.uid?drag:card;const cardSize=resizing?.uid===card.uid?resizing.size:(card.size??1);return <div key={card.uid} className={`placed-card ${selected===card.uid?'is-selected':''} ${drag?.uid===card.uid?'is-dragging':''}`} style={{left:at.x,top:at.y,width:CARD_WIDTH*cardSize,height:CARD_HEIGHT*cardSize,zIndex:selected===card.uid?10000:card.z}} data-card-uid={card.uid} data-face={card.faceUp?'open':'closed'} data-x={card.x} data-y={card.y}>{current.showNumbers?<span className="card-number">{card.number}</span>:null}<button className="card-surface" style={{transform:`rotate(${card.rotation??0}deg)`}} onPointerDown={e=>beginDrag(e,'table',card.uid)} onPointerMove={moving} onPointerUp={endDrag} onPointerCancel={()=>{dragRef.current=null;setDrag(null);}} onClick={e=>cardClick(card.uid,'table',e.detail===0)} aria-label={`Карта ${card.number} на столе, ${card.faceUp?'открыта':'рубашкой вверх'}`}><Face id={card.cardId} deckId={current.deckId}/></button>{selected===card.uid&&!ended?<div className="card-corner-actions" role="toolbar" aria-label={`Действия с картой ${card.number}`}><button className="corner-return" title="Вернуть в колоду" aria-label="Вернуть в колоду" onClick={()=>void perform({action:'return',uid:card.uid})}><X size={20}/></button><button className="corner-rotate" title="Повернуть карту" aria-label="Повернуть карту" onClick={()=>void perform({action:'rotate',uid:card.uid})}><RotateCw size={20}/></button><button className="corner-flip" title="Перевернуть карту" aria-label="Перевернуть карту" onClick={()=>void perform({action:'face',uid:card.uid,faceUp:!card.faceUp})}><Undo2 size={20}/></button><button className="corner-zoom" title="Посмотреть крупно" aria-label="Посмотреть крупно" onClick={()=>setFocus(card.uid)}><ZoomIn size={20}/></button><button className="corner-size" title="Потяните за угол, чтобы изменить размер" aria-label="Размер карты: потяните за угол или используйте стрелки" role="slider" aria-valuemin={50} aria-valuemax={300} aria-valuenow={Math.round(cardSize*100)} aria-valuetext={`${Math.round(cardSize*100)}%`} onPointerDown={e=>beginResize(e,card)} onPointerMove={moveResize} onPointerUp={endResize} onPointerCancel={e=>endResize(e,true)} onLostPointerCapture={e=>{if(resizeRef.current)endResize(e,true);}} onKeyDown={e=>resizeKey(e,card)} onClick={e=>{e.preventDefault();e.stopPropagation();}}><Scaling size={20}/></button></div>:null}</div>;})}
   </div></div></div>
   {!current&&!ended?<div className="stage-loading"><LoaderCircle className="spin" size={28}/>Подготовка стола</div>:null}
   {current&&current.template!=='window'&&!current.table.length&&!ended&&!pendingCard?<div className="stage-welcome"><img className="welcome-emblem" src="/brand/anyma-emblem.webp" alt=""/><h1>Место для вашего разговора</h1><p>Нажмите на карту в ленте — она появится на столе.</p>{!access?<small>Начните сеанс, чтобы пригласить клиента.</small>:<small>Вы и {host?'клиент':'ведущая'} видите один стол.</small>}</div>:null}

   {pendingCard&&!ended?<div className="pending-hint" role="status"><span>Нажмите на место для выбранной карты</span><button onClick={()=>setPendingCard(null)} aria-label="Отменить выбор карты"><X size={18}/></button></div>:null}
   <div className="table-zoom" aria-label="Масштаб стола"><button onClick={()=>changeZoom(zoom-.1)} disabled={zoom<=.4} aria-label="Уменьшить масштаб">−</button><button onClick={()=>changeZoom(1)} aria-label="Масштаб 100 процентов">{Math.round(zoom*100)}%</button><button onClick={()=>changeZoom(zoom+.1)} disabled={zoom>=1.8} aria-label="Увеличить масштаб">+</button></div>
   {message?<div className="table-message" role="alert"><span>{message}</span><button onClick={()=>setMessage('')} aria-label="Скрыть сообщение"><X size={17}/></button></div>:null}
   {ended?<div className="ended-cover"><img className="ended-emblem" src="/brand/anyma-emblem.webp" alt=""/><h1>Встреча завершена</h1><p>Эта ссылка больше не открывает комнату.</p><button className="table-primary" onClick={leave}>К новому столу</button></div>:null}
  </section>
  <section className={`deck-panel ${collapsed?'is-collapsed':''} ${(current?.deckId==='memory'||current?.deckId==='voice'||current?.deckId==='dialogue')?'is-phrase-deck':current?.deckId==='palette'?'is-palette-deck':''}`} aria-label="Панель колоды"><div className="deck-tools"><button className="tool-btn panel-toggle" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'Развернуть панель':'Свернуть панель'} title={collapsed?'Развернуть панель':'Свернуть панель'}>{collapsed?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button><div className="deck-tool-scroll" ref={toolsRef}><button className="tool-btn" disabled={!usable||!current?.deck.length} onClick={()=>void perform({action:'shuffle'})}><Shuffle size={18}/>Перемешать</button><button className="tool-btn" disabled={!usable} onClick={()=>void perform({action:'mode',mode:current?.mode==='open'?'closed':'open'})} title={current?.mode==='open'?'Сейчас лента открыта':'Сейчас лента закрыта'}>{current?.mode==='open'?<EyeOff size={18}/>:<Eye size={18}/>}<span>{current?.mode==='open'?'В закрытую':'В открытую'}</span></button><button className="tool-btn" disabled={!usable} onClick={()=>void perform({action:'numbering',value:!current?.showNumbers})}><Hash size={18}/>{current?.showNumbers?'Скрыть нумерацию':'Показать нумерацию'}</button><button className="tool-btn" disabled={!usable||!current?.deck.length} onClick={()=>void perform({action:'draw',faceUp:current?.mode==='open'})}><Dices size={18}/>Случайная карта</button><button className="tool-btn" disabled={!usable||!current?.deck.length} onClick={()=>void perform({action:'all',faceUp:current?.mode==='open'})}><Layers size={18}/>Колоду на стол</button><button className="tool-btn" disabled={!usable} onClick={()=>void perform({action:'template',value:current?.template==='window'?'none':'window'})} aria-pressed={current?.template==='window'}><LayoutGrid size={18}/>Шаблон 2×2</button></div><button className="tool-btn clear-table" title="Очистить стол" aria-label="Очистить стол" disabled={!usable||!host||!current?.table.length} onClick={clear}><Trash2 size={18}/><span>Очистить стол</span></button><span className="deck-count" title="Осталось в колоде">{current?current.deck.length+" / "+(current.deck.length+current.table.length):"…"}</span></div>
   {!collapsed?<div className="deck-strip" ref={stripRef} data-testid="deck-strip">{current?.deck.map(card=><div className={`ribbon-card ${pendingCard===card.uid?'is-pending':''}`} key={card.uid} data-deck-uid={card.uid}>{current.showNumbers?<span className="ribbon-number">{card.number}</span>:<span className="number-spacer"/>}<button className="card-surface" disabled={!usable} onPointerDown={e=>beginDrag(e,'deck',card.uid)} onPointerMove={moving} onPointerUp={endDrag} onPointerCancel={()=>{dragRef.current=null;setDrag(null);}} onClick={e=>cardClick(card.uid,'deck',e.detail===0)} aria-label={`Взять карту ${card.number}, ${current.mode==='open'?'открыто':'вслепую'}`}><Face id={card.cardId} deckId={current.deckId}/></button></div>)}{current&&!current.deck.length?<p className="empty-ribbon">Все карты на столе. Выбранную карту можно вернуть в колоду.</p>:null}</div>:null}
  </section>
  {drag?.source==='deck'&&current?<div className="drag-ghost" style={{left:drag.clientX-CARD_WIDTH*scale/2,top:drag.clientY-CARD_HEIGHT*scale/2,width:CARD_WIDTH*scale,height:CARD_HEIGHT*scale}}><Face id={current.deck.find(c=>c.uid===drag.uid)?.cardId??null} deckId={current.deckId}/></div>:null}
  {focused&&current?<CardViewer cards={current.table} uid={focused.uid} deckId={current.deckId} numbers={current.showNumbers} change={setFocus} close={()=>setFocus(null)}/>:null}
  {about&&current&&usable?<DeckGuide key={current.deckId} id={current.deckId} close={()=>setAbout(false)}/>:null}
  {pendingDeck&&host&&usable?<Dialog title="Хотите сменить колоду?" close={()=>setPendingDeck(null)}>
   <p>Карты будут убраны со стола.</p>
   <div className="deck-confirm-actions">
    <button className="tool-btn" onClick={()=>setPendingDeck(null)}>Отмена</button>
    <button className="table-primary" onClick={()=>changeDeck(pendingDeck,true)}>Сменить колоду</button>
   </div>
  </Dialog>:null}
  {sharing&&invite?<Dialog title="Пригласить клиента" close={()=>setSharing(false)}><p>Клиент откроет общий стол без аккаунта и установки.</p><label className="invite-label" htmlFor="invite-url">Гостевая ссылка</label><input id="invite-url" className="invite-input" readOnly value={invite} onFocus={e=>e.target.select()}/><div className="invite-buttons"><button className="table-primary" onClick={()=>void copy()}>{copied?<Check size={18}/>:<Copy size={18}/>} {copied?'Ссылка скопирована':'Скопировать ссылку'}</button><a href={invite} target="_blank" rel="noreferrer">Открыть гостевую ссылку</a></div><p className="invite-note">Ссылка действует до завершения встречи, максимум 24 часа. Ответы и история не записываются.</p></Dialog>:null}
  {info?<Dialog title="Работа с общим столом" close={()=>setInfo(false)}><ol className="help-steps"><li>Нажмите карту в нижней ленте. Карты появляются на столе слева направо, рядами. Их также можно перетаскивать.</li><li>Нажмите карту на столе. Вокруг неё появятся кнопки поворота, переворота, размера, просмотра и возврата в колоду. Потяните нижний правый угол для плавного изменения размера. Само нажатие карту не переворачивает.</li><li>Нажмите лупу и листайте карты на столе кнопками, стрелками клавиатуры или свайпом. Закрытые карты останутся рубашкой вверх.</li><li>Для расклада «Четыре стороны себя» включите шаблон 2×2 на пустом столе. После двух открытых карт переключите ленту в закрытый режим и выберите ещё две.</li><li>Начните сеанс и отправьте клиенту гостевую ссылку. Оба участника могут работать с картами.</li><li>Масштаб, прокрутка и крупный просмотр индивидуальны. Положение, поворот, размер и стороны карт общие.</li></ol><p className="invite-note">Для разговора используйте привычный видеозвонок. Это инструмент для беседы, не тест и не диагноз.</p></Dialog>:null}
 </div>;
}
