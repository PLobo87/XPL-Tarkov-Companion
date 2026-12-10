'use strict';
function syncPage(){
 const seq=uiSeq;
 let relay='checking',launching=false;
 const labels={checking:'Wird geprüft …',off:'Aus',starting:'Startet …',running:'Läuft',missing:'Nicht installiert',error:'Status unbekannt',offline:'Companion-Dienst neu starten'};
 let data={},busy=false,writing=false,tab=book.syncRequest||book.syncLast?'manual':'auto';
 show(head('Tarkov  /  Lokale Bilderkennung','Sync','<button data-go="lager">'+ico('lager')+'Zum Lager</button><button id="seeOCR">'+ico('search')+'Erkennung</button>')+
 `<section class="card" style="grid-column:1/-1"><div class="sectionHead"><h2 id="prepTitle">Ausrüstungscheck</h2><button role="switch" id="f9External" aria-checked="${!!book.f9External}">F9-Auswahl im Companion öffnen</button></div><p class="hint">Aus für einen Monitor · Ein für die Haupt-App auf dem zweiten Bildschirm</p><div id="prepRows" class="tools" style="flex-wrap:wrap"></div></section><div id="syncStation"></div>
 <section class="card" style="grid-column:1/-1"><div class="sectionHead" style="flex-wrap:wrap;gap:12px">
 <div><h2>Hintergrunddienste</h2><span id="serviceInfo" role="status"></span></div>
 <div class="tools"><button id="relayToggle" role="switch" aria-checked="false" disabled>Relay · Aus</button><button id="serviceStart"  class="primary">Relay und Bruno starten</button><button id="servicePrefs">Bruno einstellen</button></div></div><p class="hint">Relay erlaubt Klicks und Scrollen nur für einzeln gestartete Durchläufe. Esc oder eigene Mausbewegungen stoppen den Lauf. Die Bilderkennung bleibt unabhängig.</p></section>
 <section class="card hideoutBox"  id="hideoutPanel"></section>
 <section class="syncMission">
    <div class="missionTop">
      <div class="missionHeading"><span class="missionMark">${ico('plan')}</span><div><h2>Aufgaben abgleichen</h2><div id="taskStatus" role="status"></div></div></div>
      <div class="tools"><button id="taskStart" class="primary">${ico('refresh')} Abgleich starten</button><button id="taskFinish" hidden>Abgleich beenden</button><button data-go="supplies">${ico('search')} Fundliste</button></div>
    </div>
    <div class="missionHeading" style="padding:1rem 1.4rem;flex-wrap:wrap"><button id="taskWalk" class="primary">Mit Relay alle drei Reiter lesen</button><div><strong id="walkStatus" role="status"></strong><small style="display:block;color:var(--muted);margin-top:.3em">Character → Tasks · Suchfeld leer lassen · Maus ruhen lassen · Esc zum Stoppen</small></div></div>
    <details id="taskRoster" hidden></details>
    <div id="questNeeds" aria-live="polite"></div>
    <details class="syncHelp"><summary>So geht’s</summary><p>Öffne „Tasks“ bei einem Händler in Tarkov. Lass jede aktive Aufgabe etwa eine Sekunde sichtbar. Der Companion liest die Ziele lokal und ergänzt deine Fundliste. FiR bedeutet „im Raid gefunden“. Der Durchlauf endet nach 30 Minuten oder wenn du ihn beendest.</p></details>
 </section>
 <div class="syncLower">
  <section class="card"><div class="sectionHead"><h2>${ico('lager')} Inventar abgleichen</h2><strong id="relayState" role="status"></strong></div>
   <div id="sweepInfo" role="status"></div><div id="wheelInfo" class="hint" role="status"></div>
   <div class="tools"><button id="relayOpen" hidden>Relay starten</button><button id="wheelStart">Mit Relay scrollen</button><button id="syncOnce"></button><button id="syncFinish">Beenden & prüfen</button></div>
   <details class="syncHelp"><summary>So geht’s</summary><p>Für den manuellen Abgleich Gear öffnen, oben beginnen und mit einem Drittel Überlappung scrollen. Pro Abschnitt auf die nächste Sichtung warten. Für den automatischen Lauf Relay öffnen, nach dem Start binnen 30 Sekunden zu Gear wechseln und die Maus ruhen lassen. Mausbewegung, Esc oder Fensterwechsel stoppen den Lauf. Geschlossene Boxen separat öffnen.</p></details>
  </section>
  <section class="card"><div class="sectionHead"><h2>${ico('search')} Automatisch mitlesen</h2></div>
   <div id="watchInfo" role="status"></div>
   <p class="hint">Nur bei aktivem Tarkov. Optionale Raid-Bilder unter „Lokal · Details“.</p>
   <div class="tools"><button id="syncAuto"></button><button id="ocrResume" hidden>OCR fortsetzen</button></div>
  </section>
 </div>`+
 '<section class="card syncReview"><div class="sectionHead"><h2>Sichtungen prüfen</h2><div id="syncTabs"></div></div><p class="hint">Gezählt werden lesbare Namen, keine Stapelmengen. Bei Lücken gilt die höchste gesichtete Menge pro Abschnitt. Nur bestätigte Mengen erscheinen im geprüften Register. Keine automatische Änderung von FiR oder Reserve.</p><div id="syncRows"></div></section>');
 const active=()=>book.syncRequest&&Date.now()-Number(book.syncRequest)<1800000;
 const date=t=>new Date(t*1000).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 async function write(patch){
  if(writing)return false;writing=true;
  const old={};for(const k of Object.keys(patch))old[k]=book[k];
  Object.assign(book,patch);
  try{const snapshot=structuredClone(book),task=saveChain.then(()=>api('book',snapshot));saveChain=task.catch(()=>{});await task;return true}
  catch{Object.assign(book,old);toast('Speichern fehlgeschlagen. Bitte erneut versuchen.');return false}
  finally{writing=false;if(seq===uiSeq)draw()}
 }
 function draw(){
  drawServices();
  drawHideout(data,write,writing);
  showSyncState(data);
  const live=Date.now()/1000-data.updated<16,reg=data.stockSync||{},manual=reg.manual?.id===(book.syncRequest||book.syncLast)?reg.manual?.areas||{}:{};
  const run=data.wheel?.id===(book.relayRun||book.syncLast)&&(book.relayRun||book.syncLast)?data.wheel:null;
  $('#wheelInfo').textContent=run?'Relay · '+run.message+' · '+run.steps+' Schritte':book.relayRun?'Relay angefordert · Gear öffnen':'';
  $('#relayState').textContent=relay==='offline'?'Relay · Status fehlt':'Relay · '+labels[relay];
  $('#relayState').title=labels[relay];
  $('#relayOpen').hidden=relay!=='off';
  $('#relayOpen').disabled=launching;
  const taskOn=taskActive(book),ts=data.taskSync||{},same=ts.id===book.taskRequest;
  const taskInfo=!live?'Warte auf Bilderkennung':!data.taskReader?'Aufgabenleser noch nicht aktiv':book.sightPaused?'Erkennung pausiert':data.inRaid?'Im Raid pausiert':data.state==='Wartet auf Tarkov'?'Warte auf Tarkov im Vordergrund':same&&ts.stage==='Erfasst'?'Aufgabe gelesen':'Aktive Händleraufgabe öffnen';
  const count=same?ts.seen:0;
  $('.syncMission').classList.toggle('isReading',!!(taskOn&&live&&!book.sightPaused&&!data.inRaid&&data.state?.startsWith('Aktiv')));
  $('#taskStatus').textContent=taskOn?taskInfo+' · '+count+(count===1?' Artikelziel':' Artikelziele')+' in diesem Lauf':book.taskRoster?.at?'Aufgabenübersicht · '+date(book.taskRoster.at):ts.at?'Zuletzt gelesen · '+date(ts.at):'Bereit · Nur eindeutige Ziele werden übernommen';
  $('#taskStart').hidden=taskOn;$('#taskFinish').hidden=!taskOn;
  $('#taskStart').disabled=writing||!!active()||!live||!data.taskReader||!!data.inRaid;
  $('#taskFinish').disabled=writing;
  const walk=data.walk?.id===book.taskWalk?data.walk:null;
  $('#taskWalk').disabled=relay!=='running'||writing||!!active()||!live||!data.walkReader||!!data.inRaid||!!walk?.running||!!data.wheel?.running;
  $('#walkStatus').textContent=walk?.message||'';
  if(walk?.running)$('#taskStatus').textContent='Relay · '+walk.message;
  $('#wheelStart').disabled=taskOn||!!active()||writing||relay!=='running'||!live||!!data.inRaid;
  const on=active(),auto=book.syncAuto!==false;
  $('#syncOnce').textContent=on?'Durchlauf aktiv':book.syncLast||book.syncRequest?'Erneut abgleichen':'Erstabgleich starten';
  $('#syncOnce').disabled=taskOn||!!on||writing||!live||!!data.inRaid;$('#syncFinish').hidden=!on;
  $('#syncAuto').textContent=auto?'Inventar automatisch · An':'Inventar automatisch · Aus';$('#syncAuto').setAttribute('role','switch');$('#syncAuto').setAttribute('aria-checked',String(auto));
  $('#syncAuto').setAttribute('aria-pressed',String(auto));$('#ocrResume').hidden=!book.sightPaused;
  $('#watchInfo').textContent=book.sightPaused?'OCR pausiert':live?data.state:'OCR nicht verbunden';
  $('#sweepInfo').textContent=Object.entries(manual).map(([area,o])=>area+' · '+o.frames+' Ansichten · '+o.gaps+' Lücken · '+date(o.at)).join(' / ')||(on?'Warte auf sichtbares Lager · maximal 30 Minuten':book.syncRequest?'Durchlauf beendet · Zeitlimit':'Bereit für einen neuen Durchlauf');
  if($('#syncRows input:focus'))return;
  $('#syncTabs').innerHTML=tabs([['manual','Durchlauf'],['auto','Hintergrund'],['review','Geprüft']],tab,'synctab');
  const src={};
  if(tab==='manual'){for(const [side,v] of Object.entries(manual))for(const [n,qty] of Object.entries(v.items))src[side+'|'+n]={qty,at:v.at}}
  else Object.assign(src,tab==='auto'?reg.latest:book.syncStock);
  const entries=Object.entries(src).sort(([a,x],[b,y])=>y.at-x.at||a.localeCompare(b));
  const html=entries.map(([key,v])=>{
   const [side,n]=key.split('|'),old=book.syncStock?.[key];
   return '<div class="syncLine" data-key="'+esc(key)+'"><div><b>'+esc(n)+'</b><div class="hint">'+esc(side)+' · '+date(v.at)+'</div></div><span>'+esc(v.qty)+' × '+(tab==='review'?'geprüft':'gelesen')+'</span><small>'+(old?'Bestätigt · '+old.qty:'Ungeprüft')+'</small><button data-confirm>Menge prüfen</button></div>'
  }).join('');
  const view=html||'<p class="hint">'+(tab==='review'?'Noch keine bestätigten Mengen.':tab==='manual'&&!on?'Starte den Erstabgleich oder wähle Hintergrund.':'Noch keine lesbaren Lagerartikel. Öffne die Ausrüstung und lasse den Ausschnitt kurz stehen.')+'</p>';
  if($('#syncRows').dataset.last!==view){$('#syncRows').innerHTML=view;$('#syncRows').dataset.last=view}
  $('#syncRows').onclick=e=>{
   if(!e.target.closest('[data-confirm]'))return;
   const k=e.target.closest('[data-key]').dataset.key,v=src[k];if(!v)return;
   dialog(title(esc(k.split('|')[1]),btn('close','Schließen','data-dismiss'))+'<form id="applyQty" class="vstack spaced"><label>Geprüfte Anzahl · '+esc(k.split('|')[0])+' <input id="syncQty" type="number" required min="0" max="9999" value="'+esc(v.qty)+'"></label><p class="hint">Null nur bestätigen, wenn der Artikel tatsächlich fehlt. Der alte Lagerplan bleibt als Momentaufnahme erhalten.</p><button class="primary">Im Register bestätigen</button></form>');
   $('#applyQty').onsubmit=async ev=>{ev.preventDefault();const qty=Number($('#syncQty').value);if(!Number.isInteger(qty)||qty<0||qty>9999)return;
    if(await write({syncStock:{...book.syncStock,[k]:{qty,at:Math.floor(Date.now()/1000)}}})){$('#dialog').close();toast('Im geprüften Register gespeichert.')}
   }
  };
 }
 async function refreshRelay(start=false,stop=false){
  if(launching)return;
  const version=++relayVersion;
  if(start||stop){launching=true;if(start)relay='starting';draw()}
  try{
   const result=await api(stop?'relay/stop':start?'relay/start':'relay',start||stop?{}:undefined);
   if(version===relayVersion)relay=result.state;
   if((start||stop)&&relay==='error')toast('Relay-Status unklar. Bitte erneut prüfen.');
  }catch{if(version===relayVersion)relay='offline'}
  finally{if(start||stop)launching=false;if(seq===uiSeq&&version===relayVersion)draw()}
 }
 let relayVersion=0;
 let orb=null,startingServices=false,orbVersion=0;
 function drawServices(){
  if(seq!==uiSeq)return;
  const btn=$('#serviceStart'),on=orb?.drone,live=on&&orb.running===true;
  const state=!orb?'Status unbekannt':!on?'Aus':orb.running===false?'Gestoppt':orb.status?.ok===false?'Taste belegt':(live?'Läuft':'Aktiviert')+' · '+orb.key;
  const toggle=$('#relayToggle');
  toggle.disabled=startingServices||launching||!['off','running'].includes(relay);
  toggle.setAttribute('aria-checked',String(relay==='running'));
  toggle.textContent='Relay · '+(relay==='running'?'Ein':labels[relay]);
  $('#serviceInfo').textContent='Relay · '+labels[relay]+'   /   Bruno · '+state;
  btn.disabled=startingServices||launching||relay==='starting'||relay==='checking'||(relay==='running'&&live);
  btn.textContent=startingServices||launching||relay==='starting'?'Bitte warten …':relay==='running'?(live?'Beide laufen':on?'Bruno erneut anfordern':'Bruno starten'):live?'Relay starten':'Relay und Bruno starten';
 }
 async function refreshOrb(start=false){
  const version=++orbVersion;
  try{
   const result=await api('profiles',start?{drone:true}:undefined);
   if(version===orbVersion)orb=result;
  }catch{if(version===orbVersion)orb=null;if(start)toast('Bruno konnte nicht starten. Profil prüfen.')}
  drawServices();
 }
 $('#relayToggle').onclick=async()=>{
  if(launching||startingServices)return;
  const stop=relay==='running';
  startingServices=true;drawServices();
  try{
   await refreshRelay(!stop,stop);
   if(stop&&relay==='off'&&seq===uiSeq){
    const patch={};
    if(book.taskWalk){patch.taskWalk='';if(book.taskRequest===book.taskWalk)patch.taskRequest=''}
    if(book.relayRun){patch.relayRun='';if(book.syncRequest===book.relayRun)patch.syncRequest=''}
    if(Object.keys(patch).length)await write(patch);
   }
  }finally{startingServices=false;if(seq===uiSeq)draw()}
 };
 $('#servicePrefs').onclick=openProfiles;
 $('#serviceStart').onclick=async()=>{
  if(startingServices)return;
  startingServices=true;drawServices();
  try{await Promise.all([refreshRelay(relay!=='running'),refreshOrb(!orb?.running||!orb?.drone)])}
  finally{startingServices=false;drawServices()}
 };
 $('#relayOpen').onclick=()=>refreshRelay(true);
 const ext=$('#f9External');
 ext.onclick=async()=>{
  ext.disabled=true;
  try{await saveSettings({f9External:!book.f9External});ext.setAttribute('aria-checked',String(!!book.f9External))}
  catch(e){toast(e.message)}finally{ext.disabled=false}
 };
 function prepView(){
  if(seq!==uiSeq)return;
  const p=data.preparation,age=Date.now()/1000-(p?.at||0),out=$('#prepRows');
  $('#prepTitle').textContent=data.inRaid?'Ausstieg · im Raid gelesen':'Ausrüstungscheck';
  if(data.inRaid){out.textContent=data.raidExits?.join('  ·  ')||'Noch keine Ausgänge gelesen. Zweimal O in Tarkov drücken.';return}
  if(book.sightPaused||!(age>=0&&age<90)||!Object.keys(p?.checks||{}).length){out.textContent=book.sightPaused?'Scan pausiert':'Öffne in Tarkov deine Ausrüstung. Nur sichtbare Gegenstände können bestätigt werden.';return}
  const image=v=>{
   const src=v&&(window.gearIcons?.[v]||window.sightingIcons?.[v]);
   return typeof src==='string'&&src.startsWith('data:image/webp;base64,')?'<img alt="" width="32" height="32" style="object-fit:contain;vertical-align:middle;margin-right:8px" src="'+esc(src)+'">':'';
  };
  out.innerHTML=Object.entries(p.checks).map(([k,v])=>'<span style="padding:8px 12px;background:#142229;border-left:3px solid '+(v?'#6de7c9':'#e9bc6a')+'">'+image(v)+esc(k)+' · '+esc(v||'nicht erkannt')+'</span>').join('')+'<small>Letzte Sichtung '+new Date(p.at*1000).toLocaleTimeString('de-DE')+' · Nicht erkannt kann auch verdeckt sein.</small>';
 }
 $('#seeOCR').onclick=()=>$('#sightChip').click();
 $('#syncTabs').onclick=e=>{const b=e.target.closest('[data-synctab]');if(b){tab=b.dataset.synctab;draw()}};
 $('#taskStart').onclick=()=>write({taskRequest:String(Date.now()),sightPaused:false,syncRequest:'',relayRun:''});
 $('#taskFinish').onclick=()=>write({taskRequest:'',taskWalk:''});
 $('#taskWalk').onclick=async()=>{
  if(relay!=='running')return;

  const id=String(Date.now());
  await write({taskWalk:id,taskRequest:id,sightPaused:false,syncRequest:'',relayRun:''});
 };
 $('#wheelStart').onclick=()=>{const id=String(Date.now());tab='manual';write({syncRequest:id,relayRun:id,sightPaused:false})};
 $('#syncOnce').onclick=()=>{tab='manual';write({syncRequest:String(Date.now()),relayRun:'',sightPaused:false})};
 $('#syncFinish').onclick=()=>{tab='manual';write({syncLast:book.syncRequest,syncRequest:'',relayRun:''})};
 $('#syncAuto').onclick=()=>write({syncAuto:book.syncAuto===false});
 $('#ocrResume').onclick=()=>write({sightPaused:false});
 async function poll(){
  if(busy)return;busy=true;refreshRelay();if(!startingServices)refreshOrb();
  try{
   const r=await fetch('/sight.json',{cache:'no-store'});if(r.ok)data=await r.json();prepView();
   const w=data.walk;
   if(w?.id&&w.id===book.taskWalk&&!w.running&&!writing&&seq===uiSeq){
    if(w.at&&w.at>(book.taskRoster?.at||0)){
     const snap=await fetch('/task-roster.json',{cache:'no-store'}).then(v=>v.json());
     if(snap.finishedRun===w.id&&seq===uiSeq){
      const merged=structuredClone(book);mergeTaskRoster(merged,snap);
      await write({taskRoster:merged.taskRoster,taskFacts:merged.taskFacts,taskRequest:''});
      $('#taskRoster').open=true;
     }
    }else if(book.taskRequest===w.id)await write({taskRequest:''});
   }
  }catch{if(data.walk?.at)toast('Aufgabenstand erneut laden')}finally{busy=false;if(seq===uiSeq)draw()}
 }
 mountStation();draw();poll();const timer=setInterval(poll,1500);teardown=()=>clearInterval(timer)
}

