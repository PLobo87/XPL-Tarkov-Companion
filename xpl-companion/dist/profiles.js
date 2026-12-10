'use strict';
const modeNames={pve:'PvE Zone',pvp:'PvP Zone','season-1':'PvP Season'};
let activeSeason=null;
function setupSeason(id){
 activeSeason=/^season-[1-9][0-9]{0,2}$/.test(id)?id:null;
 for(const k of Object.keys(modeNames))if(k.startsWith('season-'))delete modeNames[k];
 modeNames[activeSeason||'season-1']=activeSeason?'PvP Season '+activeSeason.slice(7):'PvP Season'
}
function portrait(style){
 const index=[0,1,0,2][style]??0;
 return `<span aria-hidden="true" class="operator look${style}" style="--sprite:${index*50}%"></span>`
}
async function openProfiles(){
 const p=await api('profiles'),d=$('#dialog');
 setupSeason(p.currentSeason);
 const defaults={pve:{level:3,style:0},pvp:{level:12,style:1},'season-1':{level:0,style:3}};
 const card=id=>({name:'',...(defaults[id]||{level:0,style:3}),...p.cards[id]});
 const current=card(p.mode);
 d.classList.add('modePanel');d.onclose=()=>{d.classList.remove('modePanel');d.onclose=null};
 dialog(`<div class="modeTop"><div><small>XPL &nbsp; / &nbsp; CHARAKTERE</small><h2>Dein Spielprofil</h2></div><button data-dismiss aria-label="Schließen">✕</button></div>
 <div class="modeCards">${Object.entries(modeNames).map(([id,label],i)=>{
 const c=card(id),locked=i===2&&!activeSeason,active=id===p.mode;
 return `<button class="modeCard" style="--accent:${['#9aceff','#ebc991','#60edc6'][i]}" data-mode="${id}" aria-pressed="${active}" ${locked?'disabled':''}>
 <small>${locked?'01 / KORD BREACH':i===2?'SAISON':'REGULAR'}</small><strong>${label}</strong>
 ${portrait(c.style)}<span>${locked?'Saison beendet':esc(c.name||'Charakter')+' · Level '+c.level}</span><b>${locked?'Gesperrt':active?'✓ Aktiv':'Profil wechseln →'}</b></button>`}).join('')}</div>
 <div class="modeForm"><label>Name<input id="pilotName" maxlength="22" placeholder="Charakter" value="${esc(current.name)}"></label><label>Level<input id="pilotLevel" type="number" min="0" max="999" value="${current.level}"></label>
 <label>Look<select id="pilotLook">${['Feldjacke','Shirt','Sepia','Kapuze'].map((l,i)=>`<option value="${i}" ${i===current.style?'selected':''}>${l}</option>`).join('')}</select></label><button id="savePilot">Speichern</button></div>
 <div class="modeForm"><img src="/drone.svg" alt=""><div><strong>Bruno · Schwebende Drohne</strong><br><span>Zum Verschieben ziehen · Im Raid per Taste öffnen</span></div>
 <select aria-label="Taste für Bruno" id="orbKey">${['F6','F7','F9','F10','F12'].map(k=>`<option ${k===p.key?'selected':''}>${k}</option>`).join('')}</select><button id="orbToggle">${p.drone?'Ausschalten':'Drohne an'}</button></div>
 <div class="tools" id="lookTools"><button id="lookFile">Eigenes Outfitbild</button><input id="lookInput" type="file" accept="image/png,image/jpeg,image/webp" hidden><button id="lookReset" hidden>Eigenes Bild entfernen</button><small>Lokaler Porträtausschnitt · nur dieses Profil und dieser Browser</small></div>
 <p id="modeMsg" role="status">Manuelle Auswahl · Lager, Aufgaben, Hideout und Logbuch bleiben je Profil getrennt.</p>`);
 const ownKey='xpl.look.'+p.mode;
 const inp=$('#lookInput'),info=$('#modeMsg'),remove=$('#lookReset');
 const displayLook=(url,note)=>{
  const el=$('.modeCard[aria-pressed=true] .operator');if(!el||!d.open||!inp.isConnected)return;
  el.style.backgroundImage='url("'+url+'")';el.style.backgroundSize='cover';el.style.backgroundPosition='center';el.style.aspectRatio='350/445';
  info.textContent=note
 };
 const own=localStorage.getItem(ownKey);
 if(own&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(own)){displayLook(own,'Eigenes Bild hat Vorrang vor der automatischen Aufnahme.');remove.hidden=false}
 $('#lookFile').onclick=()=>inp.click();
 remove.onclick=()=>{localStorage.removeItem(ownKey);openProfiles()};
 inp.onchange=async()=>{
  const f=inp.files[0];if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16*1024*1024){info.textContent='Bitte JPG, PNG oder WebP bis 16 MB auswählen.';return}
  let source;
  try{
   source=await createImageBitmap(f);
   if(!inp.isConnected||!d.open||p.mode!==db.mode)return;
   const c=document.createElement('canvas');c.width=350;c.height=445;
   const scale=Math.max(350/source.width,445/source.height),w=source.width*scale,h=source.height*scale;
   c.getContext('2d').drawImage(source,(350-w)/2,(445-h)/2,w,h);
   const url=c.toDataURL('image/jpeg',.91);
   localStorage.setItem(ownKey,url);remove.hidden=false;displayLook(url,'Porträt lokal gespeichert. Das Originalbild bleibt unverändert.')
  }catch{info.textContent='Bild konnte nicht geladen oder lokal gespeichert werden.'}finally{source?.close();inp.value=''}
 };
 getOutfit(p.mode).then(image=>{
   if(!image||!d.open||!inp.isConnected||localStorage.getItem(ownKey))return;
   const el=$('.modeCard[aria-pressed=true] .operator');if(!el)return;
   el.style.backgroundImage='url("data:image/jpeg;base64,'+image.jpg+'")';el.style.backgroundSize='cover';el.style.backgroundPosition='center';el.style.aspectRatio='350/445';
   $('#modeMsg').textContent='Lokale Aufnahme · '+dt(image.at*1000,true)+' · Entfernen unter Sync → Charakter';
 });
 async function set(change){
  try{await saveChain;const v=await api('profiles',change);
   if(v.mode!==p.mode){location.reload();return}
   if(change.card){$('#modeMsg').textContent='Charakter gespeichert.';return}
   await openProfiles()
  }catch(e){$('#modeMsg').textContent=e.message}
 }
 all('[data-mode]',d).forEach(b=>b.onclick=()=>b.dataset.mode===p.mode?d.close():set({mode:b.dataset.mode}));
 $('#pilotLook').onchange=()=>{
  if(localStorage.getItem(ownKey)){info.textContent='Das eigene Bild bleibt sichtbar. Der Look gilt als Ersatzbild.';return}
  const el=$('.modeCard[aria-pressed=true] .operator');if(el)el.outerHTML=portrait(+$('#pilotLook').value)
 };
 $('#savePilot').onclick=()=>{const name=$('#pilotName').value.trim(),level=Math.max(0,Math.min(999,Math.round(+$('#pilotLevel').value)));$('.modeCard[aria-pressed=true] span:not(.operator)').textContent=(name||'Charakter')+' · Level '+level;set({card:{name,level,style:+$('#pilotLook').value}})};
 $('#orbKey').onchange=()=>set({key:$('#orbKey').value});
 $('#orbToggle').onclick=()=>set({drone:!p.drone});
 if(p.drone)setTimeout(async()=>{const v=await api('profiles');if(d.open&&$('#modeMsg')&&v.status?.ok===false&&v.status.key===v.key)$('#modeMsg').textContent='Taste belegt. Bitte eine andere wählen.'},800)
}
