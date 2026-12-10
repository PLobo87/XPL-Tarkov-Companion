'use strict';
const isDev=()=>localStorage.getItem('xplDev')==='1';
function spaceScenarios(){
 const items={Tuna:8,Saury:3,Peas:6,Water:2,'Medicine case':1,Holodilnick:1,'Junk box':1,'Item case':1,CMS:3,Bandage:4,Analgin:2,Grizzly:1,Esmarch:2,OScope:1,SJ6:1,'Car battery':1,'WD-40':2,Hose:1,CPU:3,Relay:1,AA:4,Bulb:1,Ripstop:2,Berkut:1,Mechanism:1,'LK 3F':1,Takedown:1};
 const used=Object.values(items).reduce((a,b)=>a+b,0);
 return ['PvE','PvP','Season'].flatMap(mode=>[['Viel Platz',used*3],['Wenig Platz',used+2],['Überfüllt',used-8]].map(([label,capacity])=>({label:mode+' · '+label,items:{...items},capacity,used,space:true,frames:0,gaps:0})))
}
function demoStock(){
 return [['PvE · Erste Vorräte',{Tuna:3,Saury:2,CMS:2,Bandage:3,Water:2,'Medicine case':1}],
 ['PvP · Volle Regale',{Tuna:8,Peas:5,Humpback:6,Sprats:8,Saury:4,CMS:4,'AI-2':4,Bandage:6,MRE:4,'Medicine case':1,'Junk box':1,'Item case':1,Holodilnick:1}],
 ['Season · Neustart',{}],['PvP · Spezialkisten',{Munitionskiste:3,Waffenkoffer:1,Magazinkoffer:2,Spezialkoffer:1,'Großer Langkoffer':1,'Großkoffer':1,Injektortasche:1,Schlüsseletui:1,'Medicine case':1,Salewa:2,IFAK:1,Ibuprofen:1,ALU:1,Ortodont:1,MScissors:1,Awl:1,Chainlet:1,Soap:1,'Scav backpack':1,Milk:1,'Apple juice':1,'Hot Rod':2,'Condensed milk':3,Tuna:4}],
 ['Season · Sammellager',{Tuna:6,Herring:4,CMS:3,'Item case':1,'Dokumententasche':1,'Geldkoffer':1,'Transportbox':1,'Langkoffer':1,'Sortierbox':1}]].map(([label,items])=>({label,items,unitsOnly:true,capacity:128,used:Object.values(items).reduce((a,b)=>a+b,0),missing:0,extra:0,frames:0,gaps:0}))
}
function installDevOptions(d){
 const row=document.createElement('section');row.className='devControls';
 row.innerHTML='<div class="sectionHead"><h3>Entwicklermodus</h3><button role="switch" id="devSwitch">Testwerkzeuge</button></div><p class="hint">Zeigt die persönliche Codex-Anzeige, Testlager und die Vorschau der Einrichtung.</p><div class="tools"><button id="workOpen" class="primary">Auftragsliste</button><button id="conceptOpen">Assistenzkonzept</button><button id="restartGuide">Einrichtung öffnen</button><button id="previewGuide">Wizard testen</button><button id="demoShelf">Lager testen</button></div><div id="resultDemo"><h4>Raidende simulieren</h4><p class="hint">Nur Vorschau mit Bruno. Dein Logbuch bleibt unverändert.</p><div class="tools"><button id="demoQuest">Quest abgegeben</button><button id="demoWin">Überlebt</button><button id="demoDeath">Gefallen</button><button id="demoTime">Zeit abgelaufen · MIA</button></div></div>';
 d.querySelector('section').before(row);
 function draw(){const on=isDev();$('#resultDemo').hidden=!on;$('#devSwitch').setAttribute('aria-checked',String(on));$('#conceptOpen').hidden=$('#workOpen').hidden=$('#previewGuide').hidden=$('#demoShelf').hidden=!on;document.body.classList.toggle('developer',on)}
 $('#devSwitch').onclick=()=>{localStorage.setItem('xplDev',isDev()?'0':'1');draw();window.dispatchEvent(new Event('xpl-dev'));const b=$('#stockEnvironment');if(b){if(!isDev()&&$('#lab').value!=='')b.querySelector('button').click();b.hidden=!isDev()}};
 for(const [id,kind] of [['demoQuest','quest'],['demoWin','survived'],['demoDeath','death'],['demoTime','mia']]){
  $('#'+id).onclick=()=>api('preview-result',{kind}).catch(e=>toast(e.message));
 }
 $('#workOpen').onclick=openWork;
 $('#conceptOpen').onclick=openConcept;
 $('#restartGuide').onclick=()=>{d.close();guide(false)};
 $('#previewGuide').onclick=()=>{d.close();guide(true)};
 $('#demoShelf').onclick=()=>{d.close();window.demoNext='PvP · Volle Regale';go('lager')};draw()
}
const steps=[
 ['Willkommen bei XPL','Dein Companion begleitet dich lokal. Er liest das sichtbare Tarkov-Fenster und führt Lager, Aufgaben und Logbuch je Profil getrennt. Du entscheidest, wann er mitliest.'],
 ['Dein Charakter','Wähle denselben Modus wie in Tarkov. Auf Wunsch übernimmt XPL aus der deutschen oder englischen Profilauswahl einen lokalen Bildausschnitt deiner Figur, sobald die Karte eindeutig sichtbar ist.'],
 ['Was liegt im Lager?','Öffne Character → Gear. Starte im Sync das Inventar und scrolle selbst oder wähle den Relay-Durchlauf. Relay bewegt die Maus nur nach deinem Start.'],
 ['Was brauchst du noch?','Öffne Character → Tasks. Der Aufgabenlauf liest Story, Side und Operational. Mit Escape, einer Mausbewegung oder einem Fensterwechsel stoppst du den Relay-Lauf.'],
 ['Dein Hideout','Beim Öffnen einer Station liest der Companion die sichtbare Ausbaustufe automatisch. Unter Bedarf stehen die Materialien für den nächsten Ausbau.'],
 ['Bereit für den ersten Sync','Bruno, deine Drohne, öffnet das Menü per Klick oder mit der eingestellten Taste. Ein ruhendes Modell bedeutet Pause oder fehlendes Signal. Starte jeden Durchlauf einzeln in Sync.']
];
function guideArt(n,mode){
 if(n===1)return portrait(mode==='pve'?0:mode==='pvp'?1:3);
 if(n===2)return '<div class="guideGoods">'+['CMS','Saury','Bandage','MRE'].map(k=>'<img alt="'+k+'" src="'+stockRenders[k]+'">').join('')+'</div>';
 if(n===3||n===4)return '<div class="guideList"><small>BEISPIEL</small>'+ (n===3?['Story','Side','Operational']:['Medstation','Water Collector','Generator']).map((k,i)=>'<div>'+k+'<progress max="3" value="'+(3-i)+'"></progress></div>').join('')+'</div>';
 return '<img alt="" src="/drone.svg">'
}
function guide(test=false,start=0){
 const draftKey='xpl.guide.'+db.mode;
 let saved=null;
 if(!test)try{saved=JSON.parse(localStorage.getItem(draftKey))}catch{}
 if(typeof saved==='number')saved={n:saved};
 if(!start&&Number.isInteger(saved?.n)&&saved.n>=0&&saved.n<steps.length)start=saved.n;
 const d=$('#dialog');let n=start,mode=db.mode,photo=!!book.characterSync,enabled=!book.sightPaused;
 if(saved?.mode&&Object.hasOwn(modeNames,saved.mode)&&(!saved.mode.startsWith('season-')||saved.mode===activeSeason))mode=saved.mode;
 if(typeof saved?.photo==='boolean')photo=saved.photo;
 if(typeof saved?.enabled==='boolean')enabled=saved.enabled;
 function close(){d.close();d.classList.remove('welcome')}
 function render(){
  const [name,copy]=steps[n];
  if(!test)localStorage.setItem(draftKey,JSON.stringify({n,mode,photo,enabled}));
  d.classList.add('welcome');d.onclose=()=>{if(d.open)return;d.classList.remove('welcome');d.onclose=null};
  d.innerHTML=`<div class="introHead"><small>${test?'VORSCHAU · KEINE ÄNDERUNGEN':'XPL / EINRICHTUNG'} &nbsp; ${n+1} / 6</small><button aria-label="Schließen" id="later">Später</button></div>
  <div class="introTrack">${steps.map((s,i)=>`<i class="${i<=n?'done':''}"></i>`).join('')}</div>
  <div class="introBody"><div class="introArt">${guideArt(n,mode)}</div>
  <div><h2>${name}</h2><p>${copy}</p>
  ${n===0?'<p>Erfasst wird nur Tarkov im Vordergrund. Deine Auswahl gilt ab Abschluss. Die lokale Protokollauswertung läuft getrennt weiter.</p>':''}
  ${!test&&n>0?'<button id="reviewGuide">Zum Anfang</button>':''}
  ${n>0&&n<5&&!test?'<div class="guideCheck" id="stepReport"></div>':''}
  ${n===5?'<p>Prüfe vor dem Speichern die Erkennung und das Outfit. Beim Profilwechsel gelten die Einstellungen für das gewählte Profil.</p><small>Outfit '+(photo?'an':'aus')+'</small><br>':''}
  ${n===0?'<button role="switch" id="guideScan" aria-checked="'+enabled+'">Companion aktiv</button>':''}
  ${n===1?`<div class="tools">${Object.entries(modeNames).map(([k,v])=>`<button data-pick="${k}" aria-pressed="${mode===k}" ${k.startsWith('season-')&&k!==activeSeason&&!test?'disabled':''}>${v}</button>`).join('')}</div><button id="guidePic" role="switch" aria-checked="${photo}">Outfit lokal übernehmen</button>`:''}
  ${n>1&&n<5?'<small>Durchlauf '+(n-1)+' / 3 · '+modeNames[mode]+'</small>':''}
  ${n===5?'<strong>'+modeNames[mode]+' · Erkennung '+(enabled?'an':'aus')+'</strong>':''}</div></div>
  <div class="introFoot"><button id="prev" ${n===0?'disabled':''}>Zurück</button><button class="primary" id="next">${n<5?'Weiter →':test?'Testlager öffnen':'Zu Sync →'}</button></div>`;
  if(!d.open)d.showModal();
  if(!test&&$('#reviewGuide'))$('#reviewGuide').onclick=()=>{n=0;render()};
  if(!test&&$('#stepReport')){
   const report=$('#stepReport'),key=['','pic','stock','tasks','hide'][n];
   const note=document.createElement('span');report.append(note);
   if(mode===db.mode)note.dataset.checkText=key;
   note.textContent=mode===db.mode?syncReport(book,window.questSnapshot||{},window.outfitAt)[key].text:'Nach dem Profilwechsel in Sync prüfen';
   if(mode===db.mode&&(book.setupDone||book.syncLast||book.taskRoster?.at||window.outfitAt||window.questSnapshot?.hideoutLevels)){
    const again=document.createElement('button');again.textContent='In Sync prüfen / wiederholen';
    again.onclick=()=>{close();go('sync');document.querySelector('[data-scan="'+key+'"]')?.click()};report.append(again)
   }
  }
  $('#later').onclick=()=>{if(!test)localStorage.setItem('xplWelcome','later');close()};
  $('#prev').onclick=()=>{n--;render()};
  all('[data-pick]',d).forEach(b=>b.onclick=()=>{mode=b.dataset.pick;render()});
  if($('#guidePic'))$('#guidePic').onclick=()=>{photo=!photo;render()};
  if($('#guideScan'))$('#guideScan').onclick=()=>{enabled=!enabled;render()};
  $('#next').onclick=async()=>{
   if(n<5){n++;render();return}
   if(test){close();window.demoNext=demoStock()[mode==='pve'?0:mode==='pvp'?1:2].label;go('lager');return}
   const prefs={characterSync:photo,sightPaused:!enabled,setupDone:true};
   $('#next').disabled=true;
   try{await saveChain;
    if(mode!==db.mode){await api('profiles',{mode});localStorage.removeItem(draftKey);sessionStorage.setItem('guidePrefs',JSON.stringify({mode,prefs}));location.replace('/#sync');location.reload();return}
    await saveSettings(prefs);localStorage.removeItem(draftKey);localStorage.setItem('xplWelcome','done');close();go('sync')
   }catch(e){toast(e.message);$('#next').disabled=false}
  }
 }
 render()
}
async function saveSettings(change){
 const old={};for(const k of Object.keys(change))old[k]=book[k];
 Object.assign(book,change);const snap=structuredClone(book),job=saveChain.then(()=>api('book',snap));saveChain=job.catch(()=>{});
 try{await job}catch(e){Object.assign(book,old);throw e}
 showSyncState(window.questSnapshot||{})
}
function installGuide(){
 const brand=$('.brand');brand.append($('#games'));
 if(localStorage.getItem('xplDev')===null&&localStorage.getItem('xplModeIntro'))localStorage.setItem('xplDev','1');
 document.body.classList.toggle('developer',isDev());
 installServices();
 const pending=JSON.parse(sessionStorage.getItem('guidePrefs')||'null');
 if(pending?.mode===db.mode){sessionStorage.removeItem('guidePrefs');saveSettings(pending.prefs).then(()=>localStorage.setItem('xplWelcome','done')).catch(e=>toast(e.message))}
 else if(!localStorage.getItem('xplWelcome'))guide();
 showSyncState(window.questSnapshot||{})
}
async function toggleSight(){
 const stop=!book.sightPaused;
 try{await saveSettings(stop?{sightPaused:true,taskWalk:'',taskRequest:'',syncRequest:'',relayRun:'',hideoutRequest:''}:{sightPaused:false})}
 catch(e){toast(e.message)}
}
async function getOutfit(mode){
 try{const r=await fetch('/outfit-'+mode+'.json',{cache:'no-store'});if(!r.ok)return null;const p=await r.json();if(!Number.isFinite(p.at)||!p.jpg||!/^[a-zA-Z0-9+/=]+$/.test(p.jpg)||p.at*1000<=(book.characterClear||0))return null;return p}catch{return null}
}
function mountStation(){
 const root=$('#syncStation');
 root.innerHTML=`<div class="stationHero"><img src="/drone.svg" alt=""><div><small>COMPANION · SCAN</small><h2 id="flightState"></h2><div id="flightHint"></div></div><button role="switch" id="stationPower">Erkennung</button><button id="howSync">Einrichtung</button></div>
 <div class="stationLinks">${[['Charakter','Outfit','picPanel'],['Inventar','Lager','wheelStart'],['Aufgaben','Drei Reiter','taskWalk'],['Hideout','Ausbaustufen','hideoutPanel']].map(([a,b,c],i)=>`<button data-scan="${['pic','stock','tasks','hide'][i]}" data-focus-id="${c}"><small>0${i+1} / ${b}</small><strong>${a} ↘</strong><span class="scanResult"></span></button>`).join('')}</div>
 <section class="card" id="picPanel"><div class="sectionHead"><h2>Charakter abgleichen</h2><button id="photoSwitch" role="switch">Outfit-Sync</button></div><p class="hint" id="outfitHint"></p><button id="modeHint" hidden></button><div class="tools"><button id="showCard">Spielprofil ansehen</button><button id="picRemove">Ausschnitt entfernen</button></div></section>`;
 window.outfitAt=0;getOutfit(db.mode).then(p=>{window.outfitAt=p?.at||0});
 $('#stationPower').onclick=toggleSight;$('#howSync').onclick=()=>guide();$('#showCard').onclick=openProfiles;
 $('#modeHint').onclick=openProfiles;
 $('#photoSwitch').onclick=()=>saveSettings({characterSync:!book.characterSync}).catch(e=>toast(e.message));
 $('#picRemove').onclick=()=>{window.outfitAt=0;return saveSettings({characterSync:false,characterClear:Date.now()}).catch(e=>toast(e.message))};
 all('[data-focus-id]',root).forEach(b=>b.onclick=()=>{const el=document.getElementById(b.dataset.focusId).closest('section');el.scrollIntoView({block:'center',behavior:'smooth'});el.animate([{outline:'2px solid #61edcd'},{outline:'2px solid transparent'}],{duration:1600})});
}
function syncReport(b,data,photoAt,now=Date.now()){
 const recent=id=>!!id&&now>=+id&&now-Number(id)<1800000;
 const fresh=now/1000-data.updated>=0&&now/1000-data.updated<15;
 const manual=data.stockSync?.manual,areas=Object.values(manual?.areas||{}),matches=manual?.id===(b.syncRequest||b.syncLast);
 const frames=matches?areas.reduce((s,a)=>s+(+a.frames||0),0):0,gaps=matches?areas.reduce((s,a)=>s+(+a.gaps||0),0):0;
 const rows=b.taskRoster?.rows||[],levels=Object.values(data.hideoutLevels||{});
 const result=(run,seen,summary,missing,review=false)=>{
  const wait=b.sightPaused?'Pausiert':!fresh?'Offline':data.inRaid?'Im Raid pausiert':data.state?.startsWith('Wartet')?'Wartet auf Tarkov':'Läuft';
  return {run:!!run,kind:run?'active':!seen?'missing':review?'review':'done',text:(run?wait+' · ':'')+(seen?summary:missing)}
 };
 return {
  pic:result(b.characterSync&&!photoAt,photoAt,'Bild vorhanden','Modusauswahl öffnen'),
  stock:result(recent(b.syncRequest),frames,frames+' Ansichten · '+gaps+' Lücken','Keine Ansichten · Gear öffnen',gaps>0),
  tasks:result(recent(b.taskRequest)||fresh&&data.walk?.running,rows.length,(recent(b.taskRequest)?'Vorher ':'')+rows.length+' Aufgaben','Keine Übersicht · Tasks öffnen'),
  hide:result(data.state==='Aktiv · Hideout',levels.length,levels.length+' Stationen gelesen','Stationen öffnen')
 }
}
function paintReports(data){
 if(!$('#flightState')&&!$('#stepReport'))return;
 const report=syncReport(book,data,window.outfitAt);
 const check=$('#stepReport [data-check-text]');
 if(check)check.textContent=report[check.dataset.checkText].text;
 if(!$('#flightState'))return;
 for(const b of all('#syncStation [data-scan]')){
  const r=report[b.dataset.scan];b.dataset.kind=r.kind;
  b.querySelector('.scanResult').textContent=r.text
 }
 for(const [id,active] of [['taskFinish',report.tasks.run],['syncFinish',report.stock.run],['hoToggle',report.hide.run],['photoSwitch',book.characterSync]]){
  const btn=$('#'+id);if(btn)btn.classList.toggle('scanStop',!!active)
 }
}
function readerStatus(b,data,now){
 if(b.sightPaused)return ['off','Aus','Scan pausiert'];
 const age=now-data.updated;
 if(!(age>=0&&age<15)||!data.state||['Aus','Pausiert'].includes(data.state)||data.state.startsWith('Fehler'))
  return ['offline','Offline','Kein aktuelles Signal vom Leser'];
 if(data.state.startsWith('Aktiv')||data.walk?.running||data.wheel?.running)
  return ['on','Aktiv',data.state];
 return ['idle','Idle',data.state];
}
function showSyncState(data){
 if(!$('#syncMaster'))return;
 const on=!book.sightPaused;
 if(on&&book.characterSync&&Date.now()-(window.lastOutfitCheck||0)>5000){window.lastOutfitCheck=Date.now();
 fetch('/outfit-hint.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(h=>{window.modeHint=h}).catch(()=>{window.modeHint=null});getOutfit(db.mode).then(p=>{window.outfitAt=p?.at||0})}
 const [kind,state,hint]=readerStatus(book,data,Date.now()/1000);
 for(const id of ['syncMaster','stationPower']){
  const el=document.getElementById(id);if(!el)continue;
  if(id==='syncMaster'){
   el.dataset.reader=kind;el.textContent='Dienste · '+(kind==='idle'?'Bereit':state)+' ▾';
   el.title='Companion · Scan · '+hint+' · Dienste anzeigen';continue;
  }
  el.setAttribute('aria-checked',String(on));el.dataset.reader=kind;el.textContent=state;
  el.title=hint+' · '+(on?'Bilderkennung pausieren':'Bilderkennung starten');
  el.setAttribute('aria-label','Lokale Bilderkennung · '+(kind==='on'?hint:state+' · '+hint));
 }
 paintReports(data);
 if(!$('#flightState'))return;
 $('#syncStation').classList.toggle('flying',kind==='on');
 $('#flightState').textContent=state;
 $('#flightHint').textContent=hint;
 $('#photoSwitch').setAttribute('aria-checked',String(!!book.characterSync));
 $('#outfitHint').textContent=(book.characterSync?(on?'Deutsche oder englische Modusauswahl in Tarkov kurz offen lassen. Nur das aktive Profil wird übernommen.':'Erkennung pausiert.'):'Optional · Speichert nur den letzten Ausschnitt der eigenen Figur lokal.')+(window.outfitAt?' · Letztes Bild '+dt(window.outfitAt*1000,true):'');
 $('#picRemove').hidden=!window.outfitAt;
 const h=window.modeHint,btn=$('#modeHint');
 const suggested=on&&book.characterSync&&h?.source===db.mode&&h.mode!==db.mode&&['pve','pvp'].includes(h.mode)&&Date.now()/1000>=h.at&&Date.now()/1000-h.at<20;
 btn.hidden=!suggested;if(suggested)btn.textContent=modeNames[h.mode]+' erkannt · Profilwahl prüfen';
}

function serviceRows(prefs,sight,orb,relay,now){
 const [kind,label,hint]=readerStatus(prefs,sight,now);
 const flying=!!(orb?.drone&&orb.running);
 return {
  reader:[!prefs.sightPaused,kind==='idle'?hint:kind==='on'?hint:label,kind==='offline'],
  drone:[flying,!orb?'Offline':!orb.drone?'Aus':!orb.running?'Gestoppt':orb.status?.ok===false?'Taste belegt':'Läuft · '+orb.key,!orb],
  relay:[relay==='running',relay==='running'?'Ein · Maussteuerung':relay==='off'?'Aus':'Offline',!['off','running'].includes(relay)],
  outfit:[!!prefs.characterSync,!prefs.characterSync?'Aus':prefs.sightPaused?'Pausiert':kind==='offline'?'Offline':'Bereit',false]
 };
}
function installServices(){
 const names={reader:'Companion aktiv',drone:'Bruno anzeigen',relay:'Relay',outfit:'Outfit-Abgleich'};
 const purpose={reader:'Lokaler Scan · Liest Text und Bilder in Tarkov.',drone:'Drohne mit Schnellmenü · Der Scan läuft auch ohne Anzeige.',relay:'Erlaubt Klicks und Scrollen beim Abgleich.',outfit:'Übernimmt die Figur aus der Modusauswahl.'};
 $('.right').insertAdjacentHTML('afterbegin','<button id="syncMaster" popovertarget="serviceList">Dienste ▾</button>');
 const panel=document.createElement('section');
 panel.id='serviceList';panel.setAttribute('popover','auto');panel.setAttribute('aria-label','Lokale Dienste');
 panel.innerHTML='<div class="svcTop"><strong>Lokale Dienste</strong><button aria-label="Schließen" popovertarget="serviceList" popovertargetaction="hide">×</button></div>'+
  Object.entries(names).map(([id,name])=>'<button class="svcRow" role="switch" aria-label="'+name+'" aria-checked="false" disabled data-svc="'+id+'"><span>'+name+'<small>Prüfe …</small><em>'+purpose[id]+'</em></span><i></i></button>').join('')+
  '<div id="recentRead" aria-live="polite"></div><div class="svcBottom"><button data-open="sightChip">Sichtungen</button><button data-open="activity">Aktivität</button></div><div role="status"></div>';
 document.body.append(panel);
 const controls=[...panel.querySelectorAll('[data-svc]')],msg=panel.querySelector('[role=status]');
 let seq=0,timer,busy=false;
 async function refresh(){
  if(busy||!panel.matches(':popover-open'))return;
  const n=++seq;
  const [orb,r]=await Promise.all([api('profiles').catch(()=>null),api('relay').catch(()=>null)]);
  if(n!==seq||busy)return;
  const latest=window.questSnapshot?.activityLog?.[0],recent=panel.querySelector('#recentRead');
  if(latest&&recent.dataset.at!==String(latest.at)){
   recent.dataset.at=latest.at;recent.textContent='Zuletzt · '+new Date(latest.at*1000).toLocaleTimeString('de-DE')+' · '+sightLabel(latest);
   if(Date.now()/1000-latest.at<4&&!matchMedia('(prefers-reduced-motion: reduce)').matches)recent.animate([{opacity:0,transform:'translateX(12px)'},{opacity:1,transform:'none'}],{duration:350});
  }
  const rows=serviceRows(book,window.questSnapshot||{},orb,r?.state,Date.now()/1000);
  for(const b of controls){
   const [enabled,label,blocked]=rows[b.dataset.svc];
   b.disabled=blocked||orb?.mode!==db.mode;
   b.setAttribute('aria-checked',String(enabled));
   b.querySelector('small').textContent=label;
  }
 }
 panel.addEventListener('toggle',()=>{
  clearInterval(timer);seq++;
  if(panel.matches(':popover-open')){
   controls.forEach(b=>b.disabled=true);msg.textContent='';refresh();timer=setInterval(refresh,2000);
  }
 });
 for(const b of panel.querySelectorAll('[data-open]'))b.onclick=()=>{panel.hidePopover();document.getElementById(b.dataset.open).click()};
 for(const b of controls)b.onclick=async()=>{
  if(busy||b.disabled)return;
  const id=b.dataset.svc,on=b.getAttribute('aria-checked')!=='true';
  busy=true;seq++;controls.forEach(x=>x.disabled=true);msg.textContent='';
  try{
   if(id==='reader')await toggleSight();
   if(id==='outfit')await saveSettings({characterSync:on});
   if(id==='drone')await api('profiles',{drone:on});
   if(id==='relay'){
    const result=await api(on?'relay/start':'relay/stop',{});
    if(result.state!==(on?'running':'off'))throw Error('Relay konnte nicht geschaltet werden.');
    if(!on){
     const patch={};
     if(book.taskWalk){patch.taskWalk='';if(book.taskRequest===book.taskWalk)patch.taskRequest=''}
     if(book.relayRun){patch.relayRun='';if(book.syncRequest===book.relayRun)patch.syncRequest=''}
     if(Object.keys(patch).length)await saveSettings(patch);
    }
   }
  }catch(e){msg.textContent=e.message}
  finally{busy=false;refresh()}
 };
}
