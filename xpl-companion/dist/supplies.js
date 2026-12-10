'use strict';
let lootData={},supplyFocus=null;
const supplies={
 nuts:{label:'Screw nuts',de:'Schraubenmuttern',goal:5,types:['toolbox','technical-supply-crate'],wiki:'Screw_nuts',match:/\bnuts\b/i},
 salewa:{label:'Salewa',de:'Erste-Hilfe-Set',goal:2,types:['medbag','medcase','medical-supply-crate'],wiki:'Salewa_first_aid_kit',match:/\bsalewa\b/i}
};
const binNames={'toolbox':'Werkzeugkasten','technical-supply-crate':'Technikkiste','medbag':'Medizintasche','medcase':'Medizinkoffer','medical-supply-crate':'Medizinkiste'};
function needed(){return Object.keys(supplies).filter(id=>book.wants[id]?.goal>book.wants[id]?.have)}
function nearby(m,p,key){
 return (lootData[m.id]||[]).filter(b=>supplies[key].types.includes(b.type)).map(b=>({...b,d:Math.hypot(p.x-b.x,p.y-b.y)})).sort((a,b)=>a.d-b.d).slice(0,3);
}
function supplyMarkers(m){
 if(supplyFocus?.map!==m.id||!supplies[supplyFocus.key])return [];
 const {key,place}=supplyFocus,base=m.markers.find(x=>x.name===place);if(!base)return [];
 return nearby(m,base,key).map((b,i)=>({x:b.x,y:b.y,name:binNames[b.type]+' · '+(i+1),type:'loot',side:'Beide',note:supplies[key].label+' möglich. Nach Luftlinie ab '+base.name+' sortiert. Inhalt und Verfügbarkeit variieren.'}));
}
function appendSupplyLink(m,p){
 if(!needed().length||p.type==='own')return;
 const link=document.createElement('button');link.textContent='Fundorte ab hier';link.onclick=()=>go('supplies',p.name);$('#focus .focuscard').append(link)
}
function suppliesPage(place){
 const taskCard='<section class="card questCard">'+title('Quest-Items','<button data-go="sync">Zum Abgleich</button>')+'<div id="questNeeds" role="status"></div><p class="hint">FiR bedeutet „im Raid gefunden“. Die Liste trennt Abgaben, Vorrat und Funde. Beute zählt erst nach einem erfolgreichen Raid zum Vorrat.</p></section><section class="card hideoutBox">'+title('Hideout-Ausbau','<button data-go="sync">Ausbaustufen</button>')+'<div id="hideoutNeeds"></div></section>';
 if(!maps.length){show(head('Lokale Installation','Benötigte Items')+taskCard+'<p>Die Fundortsuche benötigt Kartendaten.</p>');updateTaskView(window.questSnapshot||{},Date.now()/1000);return}
 const m=maps.find(a=>a.id===book.map)||maps[0];
 const ref=m.markers.find(p=>p.name===(place||book.supplyRef?.[m.id]))||m.markers.find(p=>p.type==='poi')||m.markers[0];
 const draw=()=>suppliesPage(ref.name);
 const cards=Object.entries(supplies).map(([id,item])=>{
 const w=book.wants[id],left=w?Math.max(0,w.goal-w.have):0;
 return `<section class="card supply" data-item="${id}">${title(item.label,w?' <small>'+(left?left+' offen':'Erledigt')+'</small>':'<small>Vorschlag</small>')}
 <div class="shy">${item.de}</div>
 ${w?`<progress value="${w.have}" max="${w.goal}"></progress><div class="row"><b>${w.have} von ${w.goal} gefunden</b><div class="flex">${btn('minus','Eins weniger','data-count="-1"')}${btn('plus','Fund bestätigen','data-count="1"')}</div></div>`:''}
 <form class="flex spaced"><label>Ziel <input type="number" min="1" max="999" required value="${w?.goal||item.goal}" aria-label="Zielmenge ${item.label}"></label><button class="primary">${w?'Ändern':'Aufnehmen'}</button>${w?btn('close','Von der Liste nehmen','type="button" data-remove'):''}</form>
 <p class="hint">${item.types.map(t=>binNames[t]).join(' · ')} · ${urlLink('https://escapefromtarkov.fandom.com/wiki/'+item.wiki,'Wiki')}</p></section>`
 }).join('');
 show(head('Escape from Tarkov','Benötigte Items',`<button data-go="map">${ico('map')} ${esc(m.name)}</button>`)+
 `<div class="cols"><div>${taskCard}<details class="card"><summary>Eigene Suchziele · manuell</summary>${cards}</details></div><div><section class="card">${title('Fundorte auf '+esc(m.name))}
 <label class="formlabel">Ausgangspunkt auf der Karte<select id="sref">${m.markers.slice().sort((a,b)=>a.name.localeCompare(b.name,'de')).map(p=>`<option ${p===ref?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
 <div id="suggest">${needed().map(id=>{const matches=nearby(m,ref,id);return `<div class="todo"><div><b>${supplies[id].label}</b><div class="sub">${matches.map(x=>binNames[x.type]).join(' · ')||'Keine Daten'}</div></div>${matches.length?`<button data-find="${id}">Anzeigen</button>`:''}</div>`}).join('')||'<p>Füge links eine Zielmenge hinzu, um passende Behälter zu sehen.</p>'}</div>
 <p class="hint">Die drei nächsten möglichen Behälter ab deiner Auswahl, nach Luftlinie. Die Karte kennt deinen Standort und den tatsächlichen Inhalt nicht. ${urlLink('https://tarkov.dev/maps/','tarkov.dev')}</p></section>
 <section class="card">${title('Hinweise im Spielbild','<small id="readerStatus"></small>')}<p>Prüft auf Wunsch etwa alle zehn Sekunden sichtbare Namen deiner offenen Liste im freigegebenen Tarkov-Fenster. Nur lokale Texterkennung. Kein Ton, keine Bildspeicherung. Stoppt nach 45 Minuten.</p>
 <p class="hint">Die Erkennung kann Einträge übersehen oder verwechseln. Bestätige einen Fund selbst mit +. Es werden keine Mengen automatisch gebucht.</p><button id="readWindow"></button><p id="readHint" role="status"></p></section></div></div>`);
 for(const node of all('[data-item]')){
  const id=node.dataset.item;
  $('form',node).onsubmit=e=>{e.preventDefault();const goal=Number($('input',node).value);if(!Number.isInteger(goal)||goal<1||goal>999)return;book.wants[id]={goal,have:book.wants[id]?.have||0};persist();draw()};
  for(const b of all('[data-count]',node))b.onclick=()=>{const w=book.wants[id];w.have=Math.max(0,w.have+Number(b.dataset.count));persist();draw()};
  const remove=$('[data-remove]',node);if(remove)remove.onclick=()=>{delete book.wants[id];if(supplyFocus?.key===id)supplyFocus=null;persist();draw()}
 }
 $('#sref').onchange=e=>{book.supplyRef??={};book.supplyRef[m.id]=e.target.value;persist();suppliesPage(e.target.value)};
 for(const b of all('[data-find]'))b.onclick=()=>{supplyFocus={map:m.id,key:b.dataset.find,place:ref.name};book.hidden=(book.hidden||[]).filter(x=>x!=='loot');go(m.id,supplyMarkers(m)[0].name)};
 updateTaskView(window.questSnapshot||{},Date.now()/1000);
 updateReader();
}
