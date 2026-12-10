'use strict';
let briefEvent='',briefMap='',publishedBrief='',briefAt=0,rolePending=false;
function raidLabel(r,live){
 if(!r)return '';
 const role=['PMC','Scav'].includes(r.role)?r.role:'Rolle offen';
 return role+' · '+r.map+' · '+(live?'Im Raid':'Lädt');
}
// Menu polling and the reader can deliver journal snapshots out of order.
const latestRaidByMode=new Map();
function followRaid(r){
 const stamp=Date.parse(r?.date);
 const prior=latestRaidByMode.get(db.mode);
 if(Number.isFinite(stamp)&&stamp<=Date.now()){
  const phase=({'Kein Start':0,'Suche / Laden':1,'Gestartet':2,'Abgebrochen':3})[r.status];
  if(prior&&(stamp<prior.stamp||stamp===prior.stamp&&phase<prior.phase))return;
  if(phase!==undefined)latestRaidByMode.set(db.mode,{stamp,phase});
 }
 const sight=typeof window!=='undefined'?window.questSnapshot:null;
 const age=r?Date.now()-Date.parse(r.date):-1;
 const session=r?.date?.replace('T','_').replaceAll(':','-').replace('.','-');
 const same=!!session&&sight?.exitSession===session;
 const live=same&&sight.inRaid===true;
 const loading=r?.status==='Suche / Laden'||(r?.status==='Kein Start'&&age<90000);
 const current=r&&age>=0&&age<6300000&&(loading||r.status==='Gestartet'&&
   (same||(!sight?.exitSession&&Math.abs(age-(r.seconds||0)*1000)<15000)));
 const valid=current&&r.map&&norm(r.map)!=='unbekannt';
 const badge=typeof document!=='undefined'&&document.getElementById('raidIdentity');
 if(badge)badge.textContent=valid?raidLabel(r,live||r.status==='Gestartet'):'';
 if(!valid){briefMap='';briefEvent='';rolePending=false;return}
 const key='xpl.raid.'+db.mode;
 const first=sessionStorage.getItem(key)!==r.date;
 const changed=briefEvent===r.date&&briefMap!==r.map;
 briefEvent=r.date;briefMap=r.map;
 const target=maps.find(m=>norm(m.name)===norm(r.map)||norm(m.id)===norm(r.map));
 if(!first&&!changed){
  if((rolePending||book.side==='Alle'&&sessionStorage.getItem(key+'.pending')===r.date)&&['PMC','Scav'].includes(r.role)){
   rolePending=false;sessionStorage.setItem(key+'.pending','');
   if(book.side==='Alle'){
    if(page==='map'&&target?.id===book.map&&typeof document!=='undefined'){
     const b=[...document.querySelectorAll('#roles button')].find(b=>b.dataset.role===r.role);
     if(b)b.click();else book.side=r.role;
    }else book.side=r.role;
   }
  }
  return;
 }
 book.side=['Scav','PMC'].includes(r.role)?r.role:'Alle';
 rolePending=book.side==='Alle';
 sessionStorage.setItem(key+'.pending',rolePending?r.date:'');
 if(target)go(target.id);else {go('plan');toast(r.map+' · Keine lokale Karte installiert')}
 // A failed render must remain retryable on the next delivery.
 sessionStorage.setItem(key,r.date);
 if(typeof document!=='undefined'){
  const el=document.getElementById('raidIdentity');
  if(el)el.textContent=raidLabel(r,live||r.status==='Gestartet');
 }
}
function briefRows(roster,data,now){
 const rows=(roster?.rows||[]).filter(r=>r.quest&&(!r.until||r.until>now)).map(r=>({...r,goals:[]}));
 const seen=new Set();
 const facts=[...(data.taskSync?.rows||[]),...(book.taskFacts||[])].sort((a,b)=>(b.observedAt??b.at)-(a.observedAt??a.at));
 for(const f of facts){
  if(!f.quest||!f.name||!(f.until>now||(!f.until&&f.snapshot&&f.at===roster?.at)))continue;
  const k=[norm(f.quest),f.action,f.name,f.trader].join('|');
  if(seen.has(k))continue;seen.add(k);
  let row=rows.find(r=>norm(r.quest)===norm(f.quest)&&(!r.trader||!f.trader||r.trader===f.trader));
  if(!row&&f.until>now){row={quest:f.quest,trader:f.trader,map:f.map||'',goals:[]};rows.push(row)}
  if(row)row.goals.push(f.action+' '+f.name+' '+f.have+'/'+f.goal);
 }
 return rows.filter(r=>(r.type==='Operational'||!roster?.completed?.[r.quest])&&!r.done&&r.status!=='completed');
}
function renderBrief(data){
 const now=Date.now()/1000;
 const name=maps?.find(m=>m.id===book.map)?.name||'';
 const zone=briefMap||name;
 const all=briefRows(book.taskRoster,data,now);
 const key=m=>({streets:'streetsoftarkov',laboratory:'thelab',lab:'thelab'})[norm(m)]||norm(m);
 const customs=key(zone)==='customs';
 const priority=r=>customs?({'Background Check':-2,'Bad Rep Evidence':-1}[r.quest]||0):0;
 const match=r=>priority(r)<0||(r.map&&key(r.map)===key(zone));
 const local=all.filter(match).sort((a,b)=>priority(a)-priority(b)),any=all.filter(r=>!match(r)&&['alle','anylocation','any'].includes(norm(r.map)));
 const relevant=local.concat(any);
 const items=questSummary(data,book,now).filter(i=>i.left).map(i=>i.left+' × '+i.name+(i.needsFir?' · FiR':''));
 const ho=hideCatalog?hideResult(data):null;
 const hideout=(ho?.items||[]).filter(i=>i.left).map(i=>i.left+' × '+i.de+(i.pending?' · prüfen':''));
 const label=r=>r.quest+(Number.isInteger(r.progress)?' · '+r.progress+' %':'');
 const notes={backgroundcheck:'Taschenuhr · Tanklaster · Machinery Key',badrepevidence:'Dokument 0031 · Bürobaracke · Bunkhouse Key',searchmission:'USEC-Camp und Konvoi finden · überleben'};
 const detail=r=>r.goals.join(' · ')||r.note||notes[norm(r.quest)]||'';
 const quests=local.map(r=>label(r)+(detail(r)?' — '+detail(r):''));
 const entry=r=>questCard(r,detail(r));
 const panel=$('#planBrief'),side=$('#mapBrief');
 const put=(el,html)=>{if(el&&el._brief!==html){el.innerHTML=html;el._brief=html}};
 const stamp=book.taskRoster?.at?'Letzte Änderung '+dt(book.taskRoster.at*1000,true):'Noch kein vollständiger Abgleich';
 const group=(t,rs)=>rs.length?'<h3>'+esc(t)+' · '+rs.length+'</h3>'+rs.map(entry).join(''):'';
 if(panel)put(panel,'<div class="shy">'+esc(stamp)+(book.sightPaused?' · Erkennung pausiert':data.state?.startsWith('Aktiv')?' · Sichtbare Aufgaben werden ergänzt':' · Warte auf Tarkov')+'</div><div class="briefGrid"><div>'+group(zone,local)+group('Alle Karten',any)+'</div><div>'+group('Weitere Aufgaben',all.filter(r=>!relevant.includes(r)))+'</div></div>'+(all.length?'':'Öffne Character → Tasks oder starte den Abgleich.'));
 if(side)put(side,'<div class="row"><b>'+esc(zone)+' · '+local.length+' Aufgaben</b><button data-go="plan">Alle</button></div><div class="briefScroll">'+(local.map(entry).join('')||'Keine passenden Aufgaben erkannt')+'</div>');
 const body={map:zone,event:data.updated?briefEvent:'',items,hideout:ho?.known?hideout:['Ausbaustufen fehlen'],quests};
 const json=JSON.stringify(body);
 if((publishedBrief!==json||now-briefAt>30)&&db.mode&&data.updated){
  publishedBrief=json;briefAt=now;
  api('brief',body).catch(()=>{if(publishedBrief===json)publishedBrief=''});
 }
}
