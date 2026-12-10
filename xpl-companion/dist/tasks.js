'use strict';
// An older window can save its notebook after a map change. Restore only
// the checked task list, leaving map, player edits and newer runs untouched.
function mergeTaskRoster(book,snapshot){
 const roster=snapshot?.taskRoster;
 if(!roster?.at||!Array.isArray(roster.rows)||!Array.isArray(snapshot.taskFacts))return;
 if(book.taskRequest&&book.taskRequest===snapshot.finishedRun)book.taskRequest='';
 if((book.taskRoster?.at||0)>=roster.at)return;
 const facts=(book.taskFacts||[]).filter(r=>!r.snapshot||r.at>roster.at);
 book.taskRoster=roster;
 book.taskFacts=facts.concat(snapshot.taskFacts.filter(r=>r.snapshot&&r.at===roster.at));
}
function taskActive(book,now=Date.now()/1000){
 const age=now-Math.floor(Number(book.taskRequest)/1000);
 return !!book.taskRequest && age>=0 && age<1800;
}
function questSummary(data,book,now=Date.now()/1000){
 const stock=latestStock(data,book.syncStock),targets=new Map(),seen=new Set();
 // Keep the most recent reading of each objective. A turn-in and its find
 // counter describe the same items. Separate traders still need separate stock.
 const entries=[...(data.taskSync?.rows||[]),...(book.taskFacts||[])].sort((a,b)=>(b.observedAt??b.at)-(a.observedAt??a.at));
 for(const r of entries){
  if(book.taskRoster?.completed?.[r.quest]&&!r.until)continue;
  if(!r.trader||!r.quest||!r.name||!['Abgabe','Fund'].includes(r.action)||
     !Number.isInteger(r.goal)||!Number.isInteger(r.have)||r.goal<1||r.have<0||r.have>r.goal)continue;
  const key=JSON.stringify([r.trader,r.quest.toLowerCase(),r.name]);
  if(seen.has(key+r.action))continue;
  seen.add(key+r.action);
  if(!(r.until>now || (r.until==null && r.snapshot===true && r.at===book.taskRoster?.at)))continue;
  if(!targets.has(key))targets.set(key,{name:r.name,trader:r.trader,quest:r.quest,fir:false});
  const t=targets.get(key);
  t[r.action]=r;
  t.fir||=r.fir===true;
 }
 const byName=new Map();
 for(const t of targets.values()){
  const name=t.name;
  if(!byName.has(name))byName.set(name,{name,tasks:[],fir:0,regular:0,find:0,turned:0});
  const it=byName.get(name);
  const a=t.Abgabe,f=t.Fund;
  if(a){
   it[t.fir?'fir':'regular']+=a.goal-a.have;
   it.turned+=a.have;
  }
  if(f&&(!a||a.goal>a.have))it.find+=f.goal-f.have;
  if(a?a.goal>a.have:f.goal>f.have)it.tasks.push(t);
 }
 const items=[];
 for(const it of byName.values()){
  if(!it.tasks.length)continue;
  const stockRows=stock.filter(r=>r.name===it.name&&['Lager','Junkbox'].includes(r.side));
  const reported=book.taskOwned?.[it.name];
  const own=reported?.until>now?reported:null;
  const observed=stockRows.reduce((n,r)=>n+r.qty,0);
  const verified=stockRows.filter(r=>r.verified).reduce((n,r)=>n+r.qty,0);
  const reserve=book.junkReserve?.[it.name];
  const slots=stockRows.filter(r=>r.qty>0).flatMap(r=>Array(r.qty).fill(r.side)).join(',');
  const snapAt=data.stockSync?.manual?.areas?.Lager?.at;
  const validReserve=reserve && reserve.qty===observed && reserve.slots===slots && snapAt &&
   reserve.date===dt(snapAt*1000,true) && Number.isInteger(reserve.fir);
  const firStock=validReserve?Math.min(observed,reserve.fir):0;
  const held=own?Math.max(0,own.qty-Math.max(0,it.turned-(own.turned||0))):0;
  const usableFir=Math.max(held,firStock);
  const credited=Math.min(it.fir,usableFir);
  const total=Math.max(usableFir,verified);
  const regularCredit=Math.min(it.regular,total-credited);
  it.owned=credited+regularCredit;
  it.open=it.fir+it.regular;
  it.left=Math.max(it.find,it.open-it.owned);
  it.observed=observed;
  it.reported=!!own;
  it.needsFir=it.tasks.some(t=>t.fir);
  it.stockKnown=!!own||!!validReserve||(!it.needsFir&&verified>0);
  items.push(it);
 }
 return items.sort((a,b)=>b.left-a.left||a.name.localeCompare(b.name));
}
function taskHTML(items){
 return items.map(it=>{
  const label=it.left?(it.stockKnown?'Noch suchen':'Offen')+' · '+it.left:'Vorrat reicht';
  const info=it.open?[it.owned+' im Vorrat'+(it.reported?' (deine Angabe)':'')]:[];
  if(!it.stockKnown&&it.open)info.splice(0,1,'Vorrat unbekannt');
  if(it.observed)info.push('Lager ca. '+it.observed+(it.needsFir?' · FiR separat':''));
  const quests=it.tasks.map(t=>{
   const counters=[t.Abgabe,t.Fund].filter(Boolean).map(r=>r.have+'/'+r.goal+' '+(r.action==='Fund'?'gefunden':'abgegeben')).join(' · ');
   const end=t.Abgabe||t.Fund;
   const until=end.quest.toLowerCase()==='find and transfer'&&end.until-end.at<86400?' · bis '+new Date(end.until*1000).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):'';
   return '<div class="hint">'+esc(t.trader)+' · '+esc(t.quest)+(typeof questMeta==='function'?' '+questMeta(t).link:'')+' · '+counters+(t.fir?' · FiR':'')+until+'</div>';
  }).join('');
  return '<div class="questLine"><div><b>'+esc(it.name)+'</b>'+quests+'<div class="hint">'+esc(info.join(' · '))+'</div></div><strong>'+esc(label)+'</strong></div>';
 }).join('');
}
function taskDisplay(items,now){
 if(!items.length)return '<div class="questEmpty">'+ico('plan')+'<div><b>Keine offenen Artikel erfasst</b><p>Öffne eine aktive Händleraufgabe in Tarkov. Gelesene Ziele erscheinen hier.</p></div></div>';
 const ordered=[...items].sort((a,b)=>deadline(a)-deadline(b));
 function deadline(item){return Math.min(...item.tasks.map(t=>(t.Abgabe||t.Fund).until??Infinity))}
 return ordered.slice(0,1).map(it=>{
  const first=it.tasks[0],driver=it.name==='Screwdriver';
  const asset=driver?'/driver.svg':typeof medicalIcons!=='undefined'?medicalIcons.get(it.name):null;
  const art=asset?'<img alt="" src="'+esc(asset)+'">':ico('quest');
  const goal=it.tasks.reduce((n,t)=>n+(t.Abgabe||t.Fund).goal,0);
  const given=it.tasks.reduce((n,t)=>n+(t.Abgabe||t.Fund).have,0);
  const fill=Math.min(100,100*(goal-it.left)/goal);
  const have=it.stockKnown?it.owned:'–';
  const count=it.open>0?'Abgegeben':'Gefunden';
  const hint=it.reported?'Deine Angabe':it.observed?'Lager ca. '+it.observed+(it.needsFir?' · FiR separat':''):it.open?'Kein bestätigter Bestand':'Laut Aufgabe';
  const timeFor=t=>{
   const r=t.Abgabe||t.Fund;
   if(!r.until||r.until-r.at>=86400)return '';
   const mins=Math.max(1,Math.ceil((r.until-now)/60));
   const until=new Date(r.until*1000).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
   return '<span class="questClock">'+ico('time')+(mins>=60?Math.floor(mins/60)+' h ':'')+String(mins%60).padStart(2,'0')+' min · bis '+until+'</span>';
  };
  const details=it.tasks.map(t=>{
   const r=t.Abgabe||t.Fund;
   return '<div class="questSource"><b>'+esc(t.trader)+'</b><span>'+esc(t.quest)+'</span>'+(typeof questMeta==='function'?questMeta(t).link:'')+timeFor(t)+(it.tasks.length>1?'<span>'+r.have+' / '+r.goal+'</span>':'')+'</div>';
  }).join('');
  return `<article class="questFeature">
    <div class="questArt"><i></i>${art}<span>XPL &nbsp;/&nbsp; ${driver?'TOOLS':'ITEM'}</span></div>
    <div class="questDetail">
     <div class="questTitle"><h3>${esc(driver?'Schraubendreher':it.name)}</h3>${it.needsFir?'<span class="firMark">'+ico('check')+' FiR erforderlich</span>':''}</div>
     ${driver?'<div class="questAlias">Screwdriver</div>':''}
     ${details}
    </div>
    <div class="questMetrics">
     <div class="questNum"><div><small>${count}</small><b>${given}<em> / ${goal}</em></b></div>
      <div title="${esc(hint)}"><small>Vorrat</small><b>${have}</b></div>
      <div class="${it.left?'questShort':'questReady'}"><small>${it.left?(it.stockKnown?'Noch suchen':'Offen'):'Bereit'}</small><b>${it.left||'✓'}</b></div>
     </div>
     <div class="questMeter" aria-hidden="true"><i style="width:${fill}%"></i>${goal<=12?Array.from({length:goal-1},(_,i)=>'<s style="left:'+(i+1)*100/goal+'%"></s>').join(''):''}</div>
     <div class="questFoot">${esc(it.reported?'Vorrat laut deiner Angabe':hint)}</div>
    </div>
   </article>`;
 }).join('')+(ordered.length>1?'<div class="questExtras">'+taskHTML(ordered.slice(1))+'</div>':'');
}
function taskRosterHTML(snapshot,now){
 if(!snapshot?.at||!Array.isArray(snapshot.rows))return '';
 const groups=[['Story','Story'],['Side','Nebenaufgaben'],['Operational','Zeitaufgaben']];
 const rows=snapshot.rows.filter(r=>r.quest&&(!r.until||r.until>now));
 if(!rows.length)return '';
 const sections=groups.map(([type,label])=>{
  const entries=rows.filter(r=>r.type===type);
  if(!entries.length)return snapshot.source==='Relay'&&type==='Operational'?'<section><h3>Zeitaufgaben · 0</h3><p>Keine aktiven Zeitaufgaben</p></section>':'';
  return '<section><h3>'+label+' · '+entries.length+'</h3>'+entries.map(r=>{
   const limit=r.until?' · bis '+new Date(r.until*1000).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):'';
   const progress=Number.isInteger(r.progress)?r.progress+' %':Number.isInteger(r.previousProgress)&&r.previousAt?'Zuletzt '+r.previousProgress+' % · '+new Date(r.previousAt*1000).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'}):'Aktiv';
   const wiki=typeof questMeta==='function'?questMeta(r):{icon:'',link:''};
   return '<div class="rosterEntry"><div>'+wiki.icon+'<b>'+esc(r.quest)+'</b> '+wiki.link+'<small>'+esc([r.trader,r.map].filter(Boolean).join(' · ')+limit)+'</small></div><strong>'+esc(progress)+'</strong>'+(r.note?'<p>'+esc(r.note)+'</p>':'')+'</div>';
  }).join('')+'</section>';
 }).join('');
 return '<summary><b>'+rows.length+' Aufgaben im Abgleich</b> <span>Stand '+esc(dt(snapshot.at*1000,true))+'</span></summary><div class="rosterGrid">'+sections+'</div>';
}
function raidTaskHint(data,items,now){
 const inv=data.inventory;
 if(!data.inRaid||!data.state?.startsWith('Aktiv · Raid · Inventar')||!inv||inv.zone!=='Raid · Inventar'||now-inv.at>7||now<inv.at)return '';
 return items.filter(i=>i.left>0).map(i=>{
  const names=[i.name,...i.tasks.flatMap(t=>(t.Abgabe||t.Fund).aliases||[])];
  const held=names.find(n=>inv.items?.[n]>0),name=held||names.find(n=>inv.other?.[n]>0);
  return name?name+' · '+(held?'im Inventar':'in der Beute')+' · '+i.left+' offen'+(i.needsFir?' · FiR':'')+' · '+i.tasks[0].trader:'';
 }).filter(Boolean).join('   /   ');
}
function updateTaskView(data,now){
 if(typeof drawHideoutNeeds==='function')drawHideoutNeeds(data);
 const roster=$('#taskRoster');
 if(roster){
  const html=taskRosterHTML(book.taskRoster,now);
  if(roster._lastRoster!==html){roster.hidden=!html;roster.innerHTML=html;roster._lastRoster=html}
 }
 const items=questSummary(data,book,now);
 const dest=$('#questNeeds');
 if(dest){
  const html=taskDisplay(items,now);
  if(dest._lastQuest!==html){dest.innerHTML=html;dest._lastQuest=html}
 }
 let band=$('#raidTaskHint');
 const msg=book.sightPaused?'':raidTaskHint(data,items,now);
 if(msg&&!band){
  band=document.createElement('aside');band.id='raidTaskHint';band.setAttribute('role','status');document.body.append(band);
 }
 if(band){band.hidden=!msg;band.textContent=msg?'Questfund · '+msg:''}
}
