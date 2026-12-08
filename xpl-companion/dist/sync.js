'use strict';
function syncPage(){
 const seq=uiSeq;
 let relay='checking',launching=false;
 const labels={checking:'Wird geprüft …',off:'Aus',starting:'Startet …',running:'Läuft',missing:'Nicht installiert',error:'Status unbekannt',offline:'Companion-Dienst neu starten'};
 let data={},busy=false,writing=false,tab=book.syncRequest||book.syncLast?'manual':'auto';
 show(head('Tarkov  /  Lokale Bilderkennung','Sync','<button data-go="lager">Zum Lager</button><button id="seeOCR">OCR & Aufgaben</button>')+
 '<div class="cols syncPanels"><section class="card"><div class="eyebrow">01 · Geführter Durchlauf</div><h2>Inventar abgleichen</h2><div class="tools"><strong id="relayState" role="status"></strong><button id="relayOpen" hidden>Relay starten</button></div><p>Manuell · Öffne Gear, beginne oben und scrolle mit einem Drittel Überlappung. Warte pro Abschnitt auf die nächste Sichtung.</p><p>Automatisch · XPL Relay muss geöffnet sein. Nach dem Start binnen 30 Sekunden zu Gear wechseln und die Maus ruhen lassen. Relay scrollt das Hauptlager von oben nach unten. Mausbewegung, Esc oder Fensterwechsel stoppen den Lauf. Boxen separat öffnen.</p><div class="tools"><button id="wheelStart" class="primary">Mit Relay scrollen</button><button id="syncOnce"></button><button id="syncFinish">Beenden & prüfen</button></div><div id="wheelInfo" role="status"></div><div id="sweepInfo" role="status"></div></section>'+
 '<section class="card"><div class="eyebrow">02 · Beim Spielen</div><h2>Automatisch mitlesen</h2><p>Solange der Companion läuft und Tarkov im Vordergrund ist, werden sichtbare Lagertexte lokal erkannt. Geschlossene Boxen und unlesbare Fächer bleiben offen.</p><div class="tools"><button id="syncAuto"></button><button id="ocrResume" hidden>OCR fortsetzen</button></div><div id="watchInfo" role="status"></div></section></div>'+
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
  const live=Date.now()/1000-data.updated<16,reg=data.stockSync||{},manual=reg.manual?.id===(book.syncRequest||book.syncLast)?reg.manual?.areas||{}:{};
  const run=data.wheel?.id===(book.relayRun||book.syncLast)&&(book.relayRun||book.syncLast)?data.wheel:null;
  $('#wheelInfo').textContent=run?'Relay · '+run.message+' · '+run.steps+' Schritte':book.relayRun?'Relay angefordert · Gear öffnen':'';
  $('#relayState').textContent='Relay · '+labels[relay];
  $('#relayOpen').hidden=relay!=='off';
  $('#relayOpen').disabled=launching;
  $('#wheelStart').disabled=!!active()||writing||relay!=='running';
  const on=active(),auto=book.syncAuto!==false;
  $('#syncOnce').textContent=on?'Durchlauf aktiv':book.syncLast||book.syncRequest?'Erneut abgleichen':'Erstabgleich starten';
  $('#syncOnce').disabled=!!on||writing;$('#syncFinish').hidden=!on;
  $('#syncAuto').textContent=auto?'Hintergrund an · pausieren':'Hintergrund einschalten';
  $('#syncAuto').setAttribute('aria-pressed',String(auto));$('#ocrResume').hidden=!book.sightPaused;
  $('#watchInfo').textContent=(book.sightPaused?'OCR pausiert':live?data.state:'OCR nicht verbunden')+' · Keine Bilddateien';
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
 async function refreshRelay(start=false){
  if(launching)return;
  const version=++relayVersion;
  if(start){launching=true;relay='starting';draw()}
  try{
   const result=await api(start?'relay/start':'relay',start?{}:undefined);
   if(version===relayVersion)relay=result.state;
   if(start&&relay==='error')toast('Relay konnte nicht gestartet werden.');
  }catch{if(version===relayVersion)relay='offline'}
  finally{if(start)launching=false;if(seq===uiSeq&&version===relayVersion)draw()}
 }
 let relayVersion=0;
 $('#relayOpen').onclick=()=>refreshRelay(true);
 $('#seeOCR').onclick=()=>$('#sightChip').click();
 $('#syncTabs').onclick=e=>{const b=e.target.closest('[data-synctab]');if(b){tab=b.dataset.synctab;draw()}};
 $('#wheelStart').onclick=()=>{const id=String(Date.now());tab='manual';write({syncRequest:id,relayRun:id,sightPaused:false})};
 $('#syncOnce').onclick=()=>{tab='manual';write({syncRequest:String(Date.now()),relayRun:'',sightPaused:false})};
 $('#syncFinish').onclick=()=>{tab='manual';write({syncLast:book.syncRequest,syncRequest:'',relayRun:''})};
 $('#syncAuto').onclick=()=>write({syncAuto:book.syncAuto===false});
 $('#ocrResume').onclick=()=>write({sightPaused:false});
 async function poll(){if(busy)return;busy=true;refreshRelay();try{const r=await fetch('/sight.json',{cache:'no-store'});if(r.ok)data=await r.json()}catch{}finally{busy=false;if(seq===uiSeq)draw()}}
 draw();poll();const timer=setInterval(poll,1500);teardown=()=>clearInterval(timer)
}

