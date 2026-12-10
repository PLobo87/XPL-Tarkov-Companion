'use strict';
function installActivity(){
 const trigger=$('#activity');
 const meter=document.createElement('button');
 meter.id='codexMeter';meter.hidden=true;trigger.before(meter);
 meter.onclick=()=>trigger.click();
 let latest=null;
 function renderQuota(){
  const age=Date.now()/1000-latest?.at;
  const rows=(latest?.windows||[]).filter(w=>Number.isFinite(w.left)&&(!w.reset||w.reset>Date.now()/1000));
  const ok=age>=0&&age<660&&rows.length;
  const label=m=>m===10080?'Woche':m&&m%60===0?(m/60)+' Std.':m?m+' Min.':'Kontingent';
  const when=t=>new Date(t*1000).toLocaleString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const v=ok?rows.reduce((a,b)=>a.left<b.left?a:b):null;
  meter.hidden=!latest||!isDev();
  meter.textContent=ok?'Codex · '+fmt(v.left)+' % frei':'Codex · –';
  meter.title=ok?label(v.minutes)+(v.reset?' · Reset '+when(v.reset):''):'Kein aktueller Kontingentstand';
  meter.style.color=ok&&v.left<15?'#ffad6e':'#72e1ce';
  const box=$('#quotaDetail');
  if(box){
   box.hidden=!latest||!isDev();
   box.innerHTML='<h3>Codex · Verbleibendes Kontingent</h3>'+(ok?rows.map(w=>'<div class="sightLine"><b>'+label(w.minutes)+' · '+fmt(w.left)+' % frei</b><span>'+(w.reset?'Reset '+when(w.reset):'Reset unbekannt')+'</span></div><progress style="width:100%;accent-color:#69e8cb" max="100" value="'+w.left+'"></progress>').join(''):'Kein aktueller Wert verfügbar.')+'<p class="hint">Kontoweit · Stand '+(latest?.at?when(latest.at):'–')+' · Aktualisierung alle fünf Minuten über Codex. Keine Kostenprognose.</p>';
  }
 }
 async function refreshMeter(){
  try{const r=await fetch('/codex-window.json',{cache:'no-store'});if(r.ok)latest=await r.json()}catch{}
  renderQuota();setTimeout(refreshMeter,30000)
 }
 window.addEventListener('xpl-dev',renderQuota);refreshMeter();
 trigger.onclick=()=>{
  dialog(title('Aktivität & Datenschutz',btn('close','Schließen','data-dismiss'))+
   '<p class="hint" id="productVersion"></p><section><h3>Raid-Bilder · lokal</h3><label>Archiv <select id="raidTrail"><option value="off">Aus</option><option value="raid">Alle 5 Sekunden und bei voller Texterkennung</option><option value="ocr">Nur bei voller Texterkennung</option></select></label>'+
   '<p class="hint">Nur im erkannten Raid mit Tarkov im Vordergrund. Pro Runde ein Ordner unter data/raid-trail. Bei 1 GB weichen die ältesten automatischen Bilder. Eine Pause stoppt neue Aufnahmen.</p><div id="trailState" role="status"></div></section>'+
   '<div id="activityBody">Lokale Daten werden geprüft …</div><p class="hint">XPL Tarkov Companion · Eigener Code unter GPL v3</p>');
  $('#productVersion').textContent='XPL Tarkov Companion · '+(document.body.dataset.productVersion?.replace('-alpha',' Alpha') || 'Version nach Neustart verfügbar');
  const target=$('#activityBody'),dlg=$('#dialog');
  dlg.querySelector('section').insertAdjacentHTML('beforebegin','<section id="quotaDetail"></section>');renderQuota();
  installDevOptions(dlg);
  const select=$('#raidTrail');
  select.value=['raid','ocr'].includes(book.raidTrail)?book.raidTrail:'off';
  select.onchange=async()=>{
   const old=book.raidTrail||'off';
   select.disabled=true;book.raidTrail=select.value;
   try{
    const snapshot=structuredClone(book),saved=saveChain.then(()=>api('book',snapshot));
    saveChain=saved.catch(()=>{});await saved;
    toast(select.value==='off'?'Raid-Archiv ausgeschaltet.':'Einstellung für Raid-Bilder gespeichert.');
   }catch{book.raidTrail=select.value=old;toast('Einstellung konnte nicht gespeichert werden.')}
   finally{select.disabled=false}
  };
  let timer,closed=false;
  dlg.addEventListener('close',()=>{closed=true;clearTimeout(timer)},{once:true});
  async function refresh(){
   let a=null;
   try{a=await api('activity')}catch{}
   if(closed||!target.isConnected)return;
   const s=window.xplSight||{},age=Date.now()/1000-s.updated,live=age>=0&&age<14;
   const t=live?s.trail:null;
   $('#trailState').textContent=(!t?'Bildarchiv erst nach Neustart der Erkennung verfügbar':
    t.error?'Speichern fehlgeschlagen · Ordner und freien Speicher prüfen':
    book.sightPaused?'Pausiert':t.mode==='off'?(select.value==='off'?'Aus':'Wartet auf aktiven Raid'):'Nimmt Raid-Bilder auf')+
    (t?.used!=null?' · '+(t.used/1e6).toLocaleString('de-DE',{maximumFractionDigits:1})+' MB belegt':'')+
    (t?.dropped?' · '+t.dropped+' Bilder ausgelassen':'');
   const time=t=>t?new Date(t*1000).toLocaleString('de-DE'):'keine Zeitangabe';
   const capture=typeof reader!=='undefined'&&reader?.stream?.getVideoTracks().some(t=>t.readyState==='live');
   const states={running:'läuft',off:'aus',missing:'nicht installiert',starting:'startet',error:'unbekannt'};
   const lines=[
    ['Tarkov-Fenster',live?s.state:'Kein aktueller Status'],
    ['Manuelle Fensterfreigabe',capture?'Aktiv':'Aus'],
    ['Relay',states[a?.relay]||'Status unbekannt'],
    ['Lager-Scrolllauf',live?(s.wheel?'Aktiv':'Inaktiv'):'Status unbekannt'],
    ['Notizbuch',time(a?.notebook)],['Letzter Raid-Eintrag',time(a?.raid)],['Erkennungsdatei',time(a?.sight)]
   ];
   const resources=performance.getEntriesByType('resource').filter(r=>/^https?:/.test(r.name));
   const remote=new Set(resources.map(r=>new URL(r.name).origin).filter(origin=>origin!==location.origin));
   target.innerHTML='<h3>Erfassung und Eingaben</h3>'+lines.map(([k,v],i)=>(i===4?'<h3>Zuletzt lokal gespeichert</h3>':'')+'<div class="sightLine"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+
    (a?'':'<p>Speicherzeiten und Relay-Status fehlen. Prüfe, ob der lokale Dienst aktuell ist.</p>')+
    '<p class="hint">Ohne Archiv bleiben automatische Aufnahmen im Arbeitsspeicher. Erkannte Texte, Bestände und Notizen können auf der Festplatte bleiben. Der Dienst liest lokale Spielprotokolle auch bei pausierter Bilderkennung. Relay kann nach separater Auslösung Eingaben senden.</p>'+
    '<h3>Netzwerk dieser Ansicht</h3><p>'+resources.filter(r=>new URL(r.name).origin===location.origin).length+' lokale Ressourcenabrufe · '+(remote.size?'Externe Ziele: '+esc([...remote].join(', ')):'Keine externen Ziele im Browserprotokoll sichtbar')+'</p>'+
    '<p class="hint">Auszug aus dem Ressourcenprotokoll dieses Fensters. Erfasst weder alle übertragenen Daten noch andere Prozesse, externe Tabs oder sämtliche Worker.</p>';
   timer=setTimeout(refresh,2500);
  }
  refresh()
 }
}
