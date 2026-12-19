import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:5173',rooms=[];let count=0;
function check(v,message){assert.ok(v,message);count++;}
async function req(path,{token,method='GET',body,headers={}}={}){const response=await fetch(base+path,{method,headers:{...(token?{Authorization:`Bearer ${token}`}:{
}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}return{status:response.status,data};}
async function create(body={}){const r=await req('/api/rooms',{method:'POST',body});assert.equal(r.status,201,JSON.stringify(r.data));rooms.push(r.data);return r.data;}
async function get(room,guest=false){const r=await req(`/api/rooms/${room.id}`,{token:guest?room.guestToken:room.hostToken});assert.equal(r.status,200,JSON.stringify(r.data));return r.data;}
async function act(room,body,guest=false,version,opId=crypto.randomUUID()){return req(`/api/rooms/${room.id}`,{token:guest?room.guestToken:room.hostToken,method:'PATCH',body:{...body,opId,version:version??(await get(room)).version}});}
try{
 const defaultRoom=await create();const defaultState=await get(defaultRoom,true);
 check(defaultState.deckId==='energy'&&defaultState.mode==='open'&&defaultState.deck.every(c=>c.cardId!==null),'A new table starts with the default open deck for both participants');
 const room=await create({deckId:'inner-support',mode:'closed'});let host=await get(room),guest=await get(room,true);
 check(host.role==='host'&&guest.role==='guest','Separate roles');
 check(host.deck.length===30&&host.table.length===0,'New free table');
 check(host.mode==='closed'&&host.deck.every(c=>c.cardId===null),'Closed deck does not disclose faces');
 check(!('guestToken'in guest)&&!JSON.stringify(guest).includes(room.hostToken),'No credentials in guest data');
 check(new Set(host.deck.map(c=>c.uid)).size===30,'Stable unique identities');
 check((await req(`/api/rooms/${room.id}`)).status===403,'Room needs a capability token');
 const other=await create({deckId:'people'});
 check((await get(other)).deck.length===34,'Deck selector uses a real second deck');
 check((await req(`/api/rooms/${other.id}`,{token:room.guestToken})).status===403,'Room isolation');
 const first=guest.deck[0].uid;
 check((await act(room,{action:'place',uid:first,x:1100,y:240,faceUp:false},true)).status===200,'Guest places a closed card on right');
 host=await get(room);check(host.table[0].uid===first&&!host.table[0].faceUp&&host.table[0].cardId===null&&host.table[0].x===1100,'Host sees same back and right-hand position');
 check(!host.deck.some(c=>c.uid===first),'Card cannot be in deck and on table');
 check((await act(room,{action:'move',uid:first,x:1220,y:390},true)).status===200,'Guest moves card');
 check((await get(room)).table[0].x===1220,'Position synchronized');
 check((await act(room,{action:'face',uid:first,faceUp:true})).status===200,'Host may flip a guest card');
 check((await get(room,true)).table[0].cardId!==null,'Client sees same revealed image');
 check((await act(room,{action:'face',uid:first,faceUp:false},true)).status===200,'Guest may flip a host-visible card back');
 const tableBeforeMode=(await get(room)).table;
 check((await act(room,{action:'mode',mode:'open'})).status===200,'Open mode');
 host=await get(room);check(host.deck.every(c=>c.cardId!==null)&&JSON.stringify(host.table)===JSON.stringify(tableBeforeMode),'Mode changes ribbon only');
 const second=host.deck[0].uid;
 check((await act(room,{action:'place',uid:second,x:500,y:100,faceUp:true})).status===200,'Host places second card face-up');
 host=await get(room);guest=await get(room,true);check(JSON.stringify(host.table)===JSON.stringify(guest.table),'Independent reads restore exact table after refresh');
 const beforeShuffle=host.table,oldOrder=host.deck.map(c=>c.uid).join();
 check((await act(room,{action:'shuffle'},true)).status===200,'Guest shuffles remaining deck');
 host=await get(room);check(host.deck.map(c=>c.uid).join()!==oldOrder&&JSON.stringify(host.table)===JSON.stringify(beforeShuffle),'Shuffle preserves all placed positions and sides');
 const order=host.deck.map(c=>c.uid).join();check((await act(room,{action:'numbering',value:false},true)).status===200&&(await get(room)).deck.map(c=>c.uid).join()===order,'Numbering leaves order unchanged');
 check((await act(room,{action:'draw',faceUp:false},true)).status===200&&(await get(room)).table.length===3,'Random unused card');
 const preserved=(await get(room)).table;
 check((await act(room,{action:'all',faceUp:true})).status===200,'Remaining deck on table');
 host=await get(room);check(host.deck.length===0&&host.table.length===30&&new Set(host.table.map(c=>c.uid)).size===30,'All cards occur exactly once');
 for(const c of preserved)check(JSON.stringify(host.table.find(t=>t.uid===c.uid))===JSON.stringify(c),'Bulk deal preserves existing cards');
 const added=host.table.filter(c=>!preserved.some(p=>p.uid===c.uid));check(added.every(c=>!host.table.some(t=>t.uid!==c.uid&&c.x<t.x+154&&c.x+154>t.x&&c.y<t.y+220&&c.y+220>t.y)),'Bulk placement avoids existing cards and each other');
 check((await act(room,{action:'clear'},true)).status===403,'Only host can clear');
 check((await act(room,{action:'deck',deckId:'people'},true)).status===403,'Guest cannot bypass clear restriction by switching decks');
 check((await act(room,{action:'return',uid:second},true)).status===200,'Guest returns a card');
 check((await get(room)).deck.length===1&&(await get(room)).table.length===29,'Return is exclusive');
 const version=(await get(room)).version;const race=await Promise.all([act(room,{action:'mode',mode:'closed'},false,version),act(room,{action:'numbering',value:true},true,version)]);
 check(race.filter(r=>r.status===200).length===1&&race.filter(r=>r.status===409).length===1,'Concurrent updates cannot overwrite');
 const opId=crypto.randomUUID();const v=(await get(room)).version;const firstOp=await act(room,{action:'template',value:'window'},false,v,opId);const replay=await act(room,{action:'template',value:'window'},false,v,opId);
 check(firstOp.status===200&&replay.status===200&&firstOp.data.version===replay.data.version,'Network retry is idempotent');
 check((await act(room,{action:'move',uid:first,x:-1,y:0},true)).status===400,'Invalid coordinates rejected');
 check((await act(room,{action:'clear'})).status===200,'Host clears');
 host=await get(room);check(host.table.length===0&&host.deck.length===30,'Clear returns all to ribbon');
 const snapshot=await create({deckId:'inner-support',mode:'open',initialCards:[{cardId:2002,number:21,x:900,y:140,faceUp:false},{cardId:2005,number:9,x:450,y:180,faceUp:true}]});
 const snap=await get(snapshot);check(snap.table[0].number===21&&snap.table[1].number===9&&new Set([...snap.table,...snap.deck].map(c=>c.number)).size===30,'Starting a session preserves unique card numbers');
 check((await get(snapshot)).table.length===2&&(await get(snapshot)).deck.length===28,'Starting a session preserves demo layout');
 const large=await create({deckId:'archetypes',mode:'open'});
 check((await get(large)).deck.length===60,'Expanded archetype deck has 60 cards');
 const dealt=await act(large,{action:'all',faceUp:true,layoutWidth:1600});check(dealt.status===200&&dealt.data.table.length===60,'All 60 cards fit on the free table');
 check(dealt.data.table.every(c=>c.x>=0&&c.y>=0&&c.x+154<=1600&&c.y+220<=3250&&!dealt.data.table.some(t=>t.uid!==c.uid&&c.x<t.x+154&&c.x+154>t.x&&c.y<t.y+220&&c.y+220>t.y)),'Sixty-card rows stay in bounds without overlapping');
 const initialLarge=dealt.data.table.map((c,index)=>({cardId:c.cardId,number:c.number,x:c.x,y:c.y,faceUp:index%2===0}));
 const imported=await create({deckId:'archetypes',mode:'closed',initialCards:initialLarge});
 const importedGuest=await get(imported,true);
 check(importedGuest.table.length===60&&importedGuest.deck.length===0,'Starting a session imports all 60 placed cards');
 check(importedGuest.table.every((c,index)=>{const source=initialLarge[index];return c.number===source.number&&c.x===source.x&&c.y===source.y&&c.faceUp===source.faceUp&&c.cardId===(source.faceUp?source.cardId:null);}),'Full-deck import preserves positions, numbers and concealed faces for the guest');
 check((await req('/api/rooms',{method:'POST',body:{},headers:{Origin:'https://example.com'}})).status===403,'Cross-origin writes rejected');
 check((await act(room,{action:'close'},true)).status===403,'Guest cannot finish session');
 const closed=await act(room,{action:'close'});check(closed.status===200&&closed.data.closed&&closed.data.table.length===0&&closed.data.deck.length===0,'Ending clears response');
 check((await req(`/api/rooms/${room.id}`,{token:room.guestToken})).status===404,'Old guest link no longer works');
 console.log(`Passed ${count} free-table checks: guest/host actions, positions, sides, deck order, bulk rows, refresh, concurrency, idempotency and closure.`);
}finally{for(const room of rooms){try{const r=await req(`/api/rooms/${room.id}`,{token:room.hostToken});if(r.status===200)await act(room,{action:'close'},false,r.data.version);}catch{}}}
