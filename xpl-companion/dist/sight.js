'use strict';
function raidTimeLeft(data,now,paused){
 const t=data.timer;
 if(paused||!data.inRaid||!data.state?.startsWith('Aktiv')||!Number.isFinite(data.updated)||
    now<data.updated||now-data.updated>=14||!Number.isFinite(t?.at)||now<t.at||now-t.at>=45||
    !Number.isInteger(t.seconds)||t.seconds<1||t.seconds>=1200)return 0;
 return Math.max(0,t.seconds-Math.floor(now-t.at));
}
function departureStage(seconds){
 return seconds<=0||seconds>600?'':seconds<=60?'Letzte Minute':seconds<=180?'Jetzt zum Ausgang':seconds<=300?'Aufbruch planen':'Ausgänge prüfen · zweimal O';
}
function inventorySample(text){
 const source=text.match(/^(Inventar|Beute) · /);if(!source)return null;
 const body=text.slice(source[0].length);
 const suffix=body.match(/ (?:\+|· weitere Arten: )(\d+)$/);
 const names=(suffix?body.slice(0,-suffix[0].length):body).split(', ').filter(Boolean);
 return {names,count:names.length+Number(suffix?.[1]||0)};
}
function sightingGroups(events){
 const groups=[];
 for(const e of events){
  const sample=inventorySample(e.text),prev=groups.at(-1);
  if(sample&&prev?.sample&&e.text.startsWith('Beute · ')===prev.text.startsWith('Beute · ')&&prev.start-e.at<=20&&prev.at-e.at<120){
   prev.start=e.at;prev.frames++;continue;
  }
  groups.push({...e,sample,start:e.at,frames:1});
 }
 return groups;
}
function sightLabel(e){
 const s=inventorySample(e.text);
 if(!s)return e.text;
 return (e.text.startsWith('Beute · ')?'Beute · ':'Inventar · ')+s.count+(s.count===1?' Artikelart':' Artikelarten')+' im letzten Bild';
}
function sightMarkup(e){
 if(!e.sample)return esc(e.text);
 const names=e.sample.names.map(n=>{
  const src=window.sightingIcons?.[n];
  return '<span class="seenItem">'+(typeof src==='string'&&src.startsWith('data:image/webp;base64,')?'<img alt="" loading="lazy" src="'+src+'">':'')+esc(n)+'</span>';
 }).join('');
 return '<b>'+esc(sightLabel(e))+'</b><span class="seenItems">'+names+'</span>'+(e.frames>1?'<small>'+e.frames+' Sichtungen zusammengefasst</small>':'');
}
function mergeSightings(old,events){
 const records=new Map();
 for(const e of [...events,...old]){
  if(!Number.isFinite(e?.at)||e.at<=0||typeof e.text!=='string'||!e.text.trim())continue;
  const text=e.text.slice(0,200);
  records.set(e.at+'|'+text,{at:e.at,text});
 }
 return [...records.values()].sort((a,b)=>b.at-a.at).slice(0,1000);
}
function storedSightings(storage,key){
 try{
  const rows=JSON.parse(storage.getItem(key)||'[]');
  return Array.isArray(rows)?mergeSightings([],rows):[];
 }catch{return []}
}
function installSight(){
 const alertBar=document.createElement('aside');
 alertBar.id='raidDeparture';alertBar.hidden=true;
 alertBar.innerHTML='<span aria-hidden="true">◷</span><strong role="alert"></strong><time aria-label="Geschätzte Restzeit"></time>';
 document.body.append(alertBar);
 const chip=document.createElement('button');
 chip.id='sightChip';chip.textContent='OCR · lokal';chip.title='Lokale Erkennung öffnen';
 $('.right').prepend(chip);
 let data={},busy=false;
 const logKey='xpl.sightings.v1.'+db.mode;
 let historyRows=storedSightings(localStorage,logKey),storageError=false;
 let lastEvent=0;
 async function remember(events){
  if(!events?.length||events[0].at===lastEvent)return;
  if((await api('profiles')).mode!==db.mode)return;
  historyRows=mergeSightings(historyRows,events);
  try{localStorage.setItem(logKey,JSON.stringify(historyRows));storageError=false}
  catch{storageError=true}
 }

 function draw(){
  const now=Date.now()/1000,live=data.updated&&now-data.updated<14;
  const sec=raidTimeLeft(data,now,book.sightPaused);
  const mode=data.adaptive&&data.state?.startsWith('Aktiv')?
   (data.inRaid?(data.state.endsWith('Inventar')?'Raid · Inventar':'Raid · Sparmodus'):data.state.includes('Aufgaben')?'OCR · Aufgaben':'OCR · lokal'):'OCR · lokal';
  chip.textContent=book.sightPaused?'OCR · Pause':sec?'Raid ≈ '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):live&&data.state?.startsWith('Aktiv')?mode:'OCR · Details';
  chip.title=live&&!book.sightPaused?data.state+' · Lokale Erkennung öffnen':'Lokale Erkennung öffnen';
  const check=data.traderCheck;
  if(live&&!book.sightPaused&&!data.inRaid&&data.state?.startsWith('Aktiv')&&check&&now>=check.at&&now-check.at<6){
   chip.textContent=check.count?'OCR · '+check.count+' Zähler':'OCR · Kein Zähler';
   chip.title=(check.count?check.quest:'Fehlt · '+check.stage)+' · lokal geprüft '+new Date(check.at*1000).toLocaleTimeString('de-DE');
  }
  chip.classList.toggle('urgent',!!sec&&sec<=180);
  window.xplSight={state:data.state,updated:data.updated,wheel:data.wheel?.running,trail:data.trail};
  window.questSnapshot=data;
  if(typeof showSyncState==='function')showSyncState(data);
  if(typeof renderBrief==='function')renderBrief(data);
  updateTaskView(data,now);
  const log=data.activityLog||[],newest=log[0]?.at||0;
  if(newest>lastEvent&&now-newest<4&&live&&!book.sightPaused){
   const master=$('#syncMaster');
   if(master&&!matchMedia('(prefers-reduced-motion: reduce)').matches)master.animate([{transform:'translateY(0)'},{transform:'translateY(-3px)',boxShadow:'0 0 14px #65e9c85c'},{transform:'translateY(0)'}],{duration:480});
  }
  lastEvent=newest;
  const panel=$('#sightBody');if(!panel)return;
  const button=$('#sightPause');
  button.setAttribute('aria-checked',String(!book.sightPaused));
  button.textContent=book.sightPaused?'Aus':'Ein';
  const state=book.sightPaused?'Pausiert':live?data.state:'Kein aktuelles Signal';
  if(!panel.querySelector('#readStream')){
   panel.innerHTML='<p class="hint" id="readState"></p><div class="svcTop"><h3 id="readCount"></h3><button id="recentFirst">Zum neuesten</button></div><div id="readStream" tabindex="0" aria-label="Sichtungsverlauf"></div><p class="hint" id="readStorage"></p>';
   panel.querySelector('#recentFirst').onclick=()=>panel.querySelector('#readStream').scrollTop=0;
  }
  panel.querySelector('#readState').textContent=state+' · Liest nur Tarkov im Vordergrund.';
  panel.querySelector('#readStorage').textContent=storageError?'Lokaler Speicher voll. Neue Einträge bleiben vorübergehend im Fenster.':'Sichtungen ändern den Bestand nicht. Bis zu 1.000 Textmeldungen pro Profil · Icons von tarkov.dev';
  const stream=panel.querySelector('#readStream');
  if(stream._rows===historyRows)return;
  stream._rows=historyRows;
  const groups=sightingGroups(historyRows);
  panel.querySelector('#readCount').textContent='Verlauf · '+groups.length;
  const anchor=stream.scrollTop>4?[...stream.children].find(el=>el.offsetTop+el.offsetHeight>stream.scrollTop):null;
  const gap=anchor?anchor.offsetTop-stream.scrollTop:0;
  const dates=new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  stream.innerHTML=groups.map(e=>'<div class="sightLine" data-stamp="'+e.at+'"><time>'+dates.format(e.at*1000)+'</time><span>'+sightMarkup(e)+'</span></div>').join('')||'<p class="hint">Noch keine Sichtungen für dieses Profil.</p>';
  const same=anchor&&stream.querySelector('[data-stamp="'+anchor.dataset.stamp+'"]');
  stream.scrollTop=same?same.offsetTop-gap:0;
 }
 async function poll(){
  if(busy)return;busy=true;
  try{const r=await fetch('/sight.json',{cache:'no-store'});if(r.ok){data=await r.json();
    let feed=data.raidFeed;
    // A window can be newer than its still-running local service.
    if(!feed && data.exitSession && (rolePending || briefEvent.replace('T','_').replaceAll(':','-').replace('.','-')!==data.exitSession)){
     const snapshot=await api('tick');
     feed={mode:snapshot.mode,latest:snapshot.raids?.[0]};
    }
    if(feed?.mode===db.mode && feed.latest){
     window.questSnapshot=data;
     followRaid(feed.latest);
    }
    await remember(data.activityLog)}
   if(data.walk?.at> (book.taskRoster?.at||0)&&!(page==='sync'&&data.walk.id&&data.walk.id===book.taskWalk&&book.taskRequest)){
    const snap=await fetch('/task-roster.json',{cache:'no-store'}).then(r=>r.json());
    if((await api('tick')).mode===db.mode)mergeTaskRoster(book,snap);
   }}catch{}finally{busy=false;draw()}
 }
 chip.onclick=()=>{
  dialog('<div class="reserve">'+title('Lokale Erkennung','<button data-dismiss>Schließen</button>')+'<div class="svcTop">Companion aktiv <button id="sightPause" role="switch" aria-label="Companion aktiv"></button></div><div id="sightBody"></div></div>');
  const button=$('#sightPause');
  button.onclick=async()=>{button.disabled=true;try{await toggleSight()}finally{button.disabled=false;draw()}};
  draw();poll();
 };
 function warn(){
  const sec=raidTimeLeft(data,Date.now()/1000,book.sightPaused),msg=departureStage(sec);
  alertBar.hidden=!msg;
  const label=alertBar.querySelector('strong');
  if(label.textContent!==msg)label.textContent=msg;
  if(!msg)return;
  alertBar.classList.toggle('critical',sec<=180);
  alertBar.querySelector('time').textContent='≈ '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 }
 poll();setInterval(poll,2000);setInterval(warn,1000);
}
