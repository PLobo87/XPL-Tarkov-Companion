const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const calls=[],saved=new Map(),panel={},side={};
let published;
const now=Date.now()/1000;
const ctx={
 db:{mode:'pvp'},page:'map',maps:[{id:'woods',name:'Woods'}],book:{map:'woods',taskRoster:{at:now,rows:[
 {quest:'Search Mission',map:'Woods',progress:40},{quest:'Other',map:'Customs'},
 {quest:'Expired',map:'Woods',until:now-5},{quest:'Shortage',map:'Alle',trader:'Therapist'}]}},
 norm:s=>String(s).toLowerCase(),sessionStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
 go:x=>calls.push(x),toast:()=>{},latestStock:()=>[],dt:String,esc:String,
 $:s=>s==='#planBrief'?panel:side,hideCatalog:null,api:async(k,b)=>{published=b}
};
for(const name of ['tasks','quest-index','quest-cards','brief'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),ctx);
const r={date:new Date(Date.now()-320000).toISOString(),status:'Suche / Laden',map:'Woods',role:'Scav'};
ctx.followRaid({...r,date:new Date(Date.now()-350000).toISOString(),status:'Abgebrochen'});ctx.followRaid({...r,date:new Date(Date.now()-1000000).toISOString(),status:'Kein Start'});
assert.equal(calls.length,0);
ctx.followRaid(r);ctx.followRaid(r);
assert.deepEqual(calls,['woods']);assert.equal(ctx.book.side,'Scav');
function render(have){ctx.renderBrief({updated:now,taskSync:{rows:[{quest:'Shortage',name:'Salewa',trader:'Therapist',goal:3,have,action:'Fund',fir:true,at:now,until:now+50}]}})}
render(1);
assert.deepEqual([...published.items],['2 × Salewa · FiR']);
assert.equal(published.quests.length,1);
assert.match(panel.innerHTML,/Salewa 1\/3/);
assert.match(panel.innerHTML,/Other/);assert.doesNotMatch(side.innerHTML,/Other|Expired/);
render(3);assert.equal(published.items.length,0);
ctx.db.mode='pve';ctx.followRaid({...r,map:'Customs'});assert.equal(calls[1],'plan');


ctx.page='map';ctx.book.map='customs';ctx.maps.push({id:'customs',name:'Customs'});
ctx.book.taskRoster.rows.push({quest:'Bad Rep Evidence',map:'Alle'},{quest:'Background Check',map:'Customs'});
render(3);
assert.match(published.quests[0],/^Background Check/);
assert.match(published.quests[1],/^Bad Rep Evidence/);
assert.equal(published.quests.length,3);

ctx.db.mode='pvp';
const longLoad={date:new Date(Date.now()-241000).toISOString(),status:'Suche / Laden',map:'Woods',role:'–'};
const badge={};
ctx.document={getElementById:()=>badge,querySelectorAll:()=>[]};
ctx.window={questSnapshot:{}};
ctx.followRaid(longLoad);
assert.equal(calls.at(-1),'woods');assert.equal(ctx.book.side,'Alle');
assert.equal(badge.textContent,'Rolle offen · Woods · Lädt');
ctx.followRaid({...longLoad,role:'Scav'});
assert.equal(ctx.book.side,'Scav');assert.equal(calls.length,3);
ctx.window.questSnapshot={inRaid:true,exitSession:longLoad.date.replace('T','_').replaceAll(':','-').replace('.','-')};
ctx.followRaid({...longLoad,role:'Scav',status:'Gestartet',seconds:241});
assert.equal(badge.textContent,'Scav · Woods · Im Raid');
assert.equal(calls.length,3);
ctx.window.questSnapshot={inRaid:false};
ctx.followRaid({...longLoad,role:'Scav',status:'Gestartet',seconds:110});
assert.equal(badge.textContent,'');
ctx.followRaid({...longLoad,status:'Abgebrochen'});
assert.equal(badge.textContent,'');

// The same raid can arrive from both the window tick and the sight poll.
const fresh={date:new Date(Date.now()-1200).toISOString(),status:'Suche / Laden',map:'Customs',role:'PMC'};
const realGo=ctx.go;
ctx.go=()=>{throw Error('map not ready')};
assert.throws(()=>ctx.followRaid(fresh),/map not ready/);
ctx.go=realGo;
ctx.followRaid(fresh);ctx.followRaid(fresh);
assert.equal(calls.at(-1),'customs');assert.equal(ctx.book.side,'PMC');
const count=calls.length;
const woods={...fresh,date:new Date().toISOString(),map:'Woods',role:'Scav'};
ctx.followRaid(woods);ctx.followRaid(woods);
assert.equal(calls.length,count+1);assert.equal(calls.at(-1),'woods');assert.equal(ctx.book.side,'Scav');
render(1);assert.equal(published.map,'Woods');assert.equal(published.event,woods.date);

// A slow reply from the previous raid must not undo the newer map or clear its badge.
ctx.followRaid(fresh);
ctx.followRaid({...fresh,status:'Abgebrochen'});
assert.equal(calls.length,count+1);
assert.equal(ctx.book.side,'Scav');
assert.equal(badge.textContent,'Scav · Woods · Lädt');
ctx.followRaid({...woods,status:'Abgebrochen'});
ctx.followRaid(woods);
assert.equal(badge.textContent,'');
assert.equal(calls.length,count+1);
// A different profile may legitimately have an earlier latest raid.
ctx.db.mode='pve';
ctx.followRaid(fresh);
assert.equal(calls.length,count+2);
assert.equal(badge.textContent,'PMC · Customs · Lädt');
ctx.followRaid({...fresh,status:'Gestartet',seconds:1});
ctx.followRaid(fresh);
assert.equal(badge.textContent,'PMC · Customs · Im Raid');
console.log('Briefing checks OK');
