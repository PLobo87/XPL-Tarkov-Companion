'use strict';
function installSight(){
 const chip=document.createElement('button');
 chip.id='sightChip';chip.textContent='OCR · lokal';chip.title='Lokale Erkennung öffnen';
 $('.right').prepend(chip);
 let data={},busy=false;
 const prices={Ratchet:[63240,2],'Flat screwdriver':[7140,1],SPlug:[5604,1],MTape:[1922,1],HDD:[3820,2],'USB-A':[885,1]};
 const fmt=n=>n.toLocaleString('de-DE');
 const time=t=>new Date(t*1000).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 function rows(items){
  return Object.entries(items||{}).sort(([a],[b])=>value(b)-value(a)).map(([k,n])=>'<div class="sightLine"><b>'+esc(k)+' × '+esc(n)+'</b><span>'+(prices[k]?fmt(value(k))+' ₽ je Feld':'Wert offen')+'</span></div>').join('')||'<p class="hint">Keine lesbaren Treffer.</p>';
 }
 function value(k){return prices[k]?.[0]/prices[k]?.[1]||0}
 function draw(){
  const now=Date.now()/1000,t=data.timer,age=now-t?.at,live=data.updated&&now-data.updated<14;
  const sec=live&&age>=0&&age<9&&!book.sightPaused&&data.state?.startsWith('Aktiv')?Math.max(0,t.seconds-Math.floor(age)):0;
  const mode=data.adaptive&&data.state?.startsWith('Aktiv')?
   (data.inRaid?(data.state.endsWith('Inventar')?'Raid · Inventar':'Raid · Sparmodus'):data.state.includes('Aufgaben')?'OCR · Aufgaben':'OCR · lokal'):'OCR · lokal';
  chip.textContent=book.sightPaused?'OCR · Pause':sec?'Raid ≈ '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):live?mode:'OCR · offline';
  chip.title=live&&!book.sightPaused?data.state+' · Lokale Erkennung öffnen':'Lokale Erkennung öffnen';
  chip.classList.toggle('urgent',!!sec&&sec<180);
  window.xplSight={state:data.state,updated:data.updated,wheel:data.wheel?.running,trail:data.trail};
  window.questSnapshot=data;
  updateTaskView(data,now);
  const panel=$('#sightBody');if(!panel)return;
  const inv=data.inventory,tasks=(data.tasks||[]).filter(q=>now-q.at<86400);
  const taskHtml=tasks.map(q=>'<div class="sightLine"><div><b>'+esc(q.name)+'</b> · '+esc(q.action)+(q.daily?' · Daily?':'')+(q.fir?' · FiR gefordert':'')+'<div class="hint">'+time(q.at)+(q.clock?' · Restzeit im Bild '+esc(q.clock):'')+'</div></div><strong>'+(q.goal==null?'Menge offen':esc(q.have)+' / '+esc(q.goal)+' · '+(q.goal-q.have)+' offen')+'</strong></div>').join('');
  const synced=taskHTML(questSummary(data,book,now));
  panel.innerHTML='<p class="hint">'+esc(live?data.state:'Keine aktuelle Verbindung')+' · Nur Tarkov im Vordergrund · Raid-Bildarchiv unter „Lokal · Details“</p><h3>Aufgaben · letzte 24 Stunden</h3>'+(synced||taskHtml||'<p>Bislang keine lesbare Anforderung. Öffne die Aufgabendetails im Spiel.</p>')+
   '<h3>Letzte Sichtung'+(inv?' · '+time(inv.at):'')+'</h3>'+(inv?'<p>'+esc(inv.zone||'Gesamtes Fenster · Zuordnung offen')+'</p>'+rows(inv.items)+(inv.other?'<p>Rechts · '+esc(inv.side)+'</p>'+rows(inv.other):''):'<p>Noch kein Inventar erkannt.</p>')+
   '<p class="hint">Nur Texttreffer, keine bestätigten Stückzahlen. FiR-Häkchen, Reserve und Verkäufe bleiben manuell. Richtwerte für sechs Artikel bei Therapist, Stand 07.12.2026 · Tarkov Market.</p>';
 }
 async function poll(){
  if(busy)return;busy=true;
  try{const r=await fetch('/sight.json',{cache:'no-store'});if(r.ok)data=await r.json()}catch{}finally{busy=false;draw()}
 }
 chip.onclick=()=>{
  dialog('<div class="reserve">'+title('Lokale Erkennung','<button data-dismiss>Schließen</button>')+'<button id="sightPause"></button><div id="sightBody"></div></div>');
  const button=$('#sightPause'),label=()=>button.textContent=book.sightPaused?'Erkennung fortsetzen':'Erkennung pausieren';
  button.onclick=async()=>{button.disabled=true;const old=!!book.sightPaused;book.sightPaused=!old;
   try{const snap=structuredClone(book);const save=saveChain.then(()=>api('book',snap));saveChain=save.catch(()=>{});await save}
   catch{book.sightPaused=old;toast('Speichern fehlgeschlagen.')}finally{button.disabled=false;label();draw()}};
  label();draw();poll();
 };
 poll();setInterval(poll,2000);
}
