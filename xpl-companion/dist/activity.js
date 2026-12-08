'use strict';
function installActivity(){
 const trigger=$('#activity');
 trigger.onclick=()=>{
  dialog(title('Aktivität & Datenschutz',btn('close','Schließen','data-dismiss'))+
   '<div id="activityBody">Lokale Daten werden geprüft …</div><p class="hint">XPL Tarkov Companion · Patrick Loboda · Eigener Code unter GPL v3</p>');
  const target=$('#activityBody'),dlg=$('#dialog');
  let timer,closed=false;
  dlg.addEventListener('close',()=>{closed=true;clearTimeout(timer)},{once:true});
  async function refresh(){
   let a=null;
   try{a=await api('activity')}catch{}
   if(closed||!target.isConnected)return;
   const s=window.xplSight||{},age=Date.now()/1000-s.updated,live=age>=0&&age<14;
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
    '<p class="hint">Die automatische Erkennung verarbeitet Bilder im Arbeitsspeicher. Erkannte Texte, Bestände und Notizen können auf der Festplatte bleiben. Der Dienst liest lokale Spielprotokolle auch bei pausierter Bilderkennung. Relay kann nach separater Auslösung Eingaben senden.</p>'+
    '<h3>Netzwerk dieser Ansicht</h3><p>'+resources.filter(r=>new URL(r.name).origin===location.origin).length+' lokale Ressourcenabrufe · '+(remote.size?'Externe Ziele: '+esc([...remote].join(', ')):'Keine externen Ziele im Browserprotokoll sichtbar')+'</p>'+
    '<p class="hint">Auszug aus dem Ressourcenprotokoll dieses Fensters. Erfasst weder alle übertragenen Daten noch andere Prozesse, externe Tabs oder sämtliche Worker.</p>';
   timer=setTimeout(refresh,2500);
  }
  refresh()
 }
}
