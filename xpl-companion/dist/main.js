'use strict';
const $=(s,p=document)=>p.querySelector(s),all=(s,p=document)=>[...p.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9а-я]/gi,'');
const fmt=n=>n==null?'–':Number(n).toLocaleString('de-DE',{maximumFractionDigits:1});
const pct=n=>n==null?'–':fmt(n)+' %';
const dur=n=>n==null?'–':Math.floor(Math.round(n)/60)+':'+String(Math.round(n)%60).padStart(2,'0');
const dt=(d,long=false)=>new Date(d).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:long?'numeric':undefined,hour:'2-digit',minute:'2-digit'});
const icons={
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
plan:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
time:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',
fit:'M9 3H3v6M15 3h6v6M21 15v6h-6M9 21H3v-6M9 9h6v6H9z',
search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
exit:'M11 3H4v18h7M10 12h11M16 7l5 5-5 5',
quest:'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
poi:'M12 3l9 9-9 9-9-9zM12 11v2',
own:'M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13M12 6a3 3 0 1 0 .01 0',
help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1.5-1 2M12 17v.1',
tarkov:'M3 20l6-11 3 5 4-10 6 16H3M7 4h.01',
refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',check:'M4 12l5 5L20 6',pen:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4'
};
const ico=k=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const btn=(k,t,attr='')=>`<button class="icon" title="${esc(t)}" aria-label="${esc(t)}" ${attr}>${ico(k)}</button>`;
const head=(k,t,a='')=>`<div class="bar"><div><div class="eyebrow">${k}</div><h1>${t}</h1></div><div class="tools">${a}</div></div>`;
const title=(t,a='')=>`<div class="sectionHead"><h2>${t}</h2>${a}</div>`;
const stats=arr=>'<div class="stats">'+arr.map(([a,b,c])=>`<article><small>${a}</small><b>${b}</b>${c?'<div class="sub">'+c+'</div>':''}</article>`).join('')+'</div>';
const grid=(cols,rows)=>`<div class="table"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const tabs=(arr,on,key)=>`<div class="tabs">${arr.map(([v,l])=>`<button data-${key}="${v}" class="${on===v?'on':''}" aria-pressed="${on===v}">${l}</button>`).join('')}</div>`;
const inp=(id,placeholder)=>`<div class="search">${ico('search')}<input type="search" autocomplete="off" id="${id}" placeholder="${placeholder}" aria-label="${placeholder}"></div>`;
const $screen=$('#screen'),urlLink=(u,label)=>`<a href="${esc(u)}" rel="noreferrer" target="_blank">${esc(label)}</a>`;
let db,book,maps,page,game,resize,teardown,saveChain=Promise.resolve(),lastCmd='',notice,uiSeq=0;
icons.sync=icons.refresh;icons.diary=icons.pen;icons.supplies=icons.search;icons.loot=icons.plus;
icons.lager='M3 4h18v5H3zM5 9v11h14V9M10 13h4';
const menus={tarkov:[['map','Karte'],['plan','Aufgaben'],['supplies','Bedarf'],['lager','Lager'],['sync','Sync'],['time','Ladezeiten'],['diary','Logbuch']]};
const windowToken=crypto.randomUUID();
let leaving=false;
window.addEventListener('pagehide',()=>{
 if(leaving)return;
 leaving=true;
 fetch('/api/window/close',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-xPL':'local','X-Window':windowToken},body:'{}'}).catch(()=>{});
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
async function api(path,body){
 const r=await fetch('/api/'+path,body===undefined?{headers:{'X-Window':windowToken}}:{method:'POST',headers:{'Content-Type':'application/json','X-xPL':'local','X-Profile':db?.mode||''},body:JSON.stringify(body)});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Lokaler Dienst nicht erreichbar');return v;
}
function toast(msg){$('#toast').textContent=msg;$('#toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('#toast').hidden=true,3700)}
function persist(){const snap=structuredClone(book);saveChain=saveChain.then(()=>api('book',snap)).catch(()=>toast('Speichern fehlgeschlagen. Verbindung prüfen.'));return saveChain}
function dialog(content){
 const d=$('#dialog');d.innerHTML=content;d.showModal();d.querySelector('[data-dismiss]')?.addEventListener('click',()=>d.close());
}
function help(){
 dialog(title('XPL Tarkov Companion',btn('close','Schließen','data-dismiss'))+`<p>Auf der Karte zoomst du mit dem Mausrad und verschiebst sie mit gedrückter Maustaste. <b>0</b> zeigt die ganze Karte. Mit <b>/</b> springst du zur Suche.</p>
 <p>Die Karten zeigen mögliche Ausgänge. Deine Position und die aktiven Ausgänge kennt nur das Spiel. Wähle einen Eintrag oder setze eine eigene Markierung.</p>
 <div class="flex"><button id="export">Notizen exportieren</button>${urlLink('/maps/credits.html','Kartenquellen')}</div>`);
 $('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(book,null,2)],{type:'application/json'}));a.download='xPL-Notizen.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
}
function go(dest,marker='',estimateUntil=0,plan=null){
 if(dest==='profiles')return openProfiles();
 if(dest==='tasks')dest='plan';
 if(dest==='help')return help();
 if(dest==='tarkov')dest='map';if(dest==='raids')dest='time';
 if(maps.some(x=>x.id===dest)){book.map=dest;dest='map'}
 if(!Object.values(menus).flat().some(m=>m[0]===dest))dest='map';
 const preview=dest==='lager'&&isDev()&&!!window.demoNext;
 game='tarkov';page=dest;if(!preview)book.page=page;
 teardown?.();teardown=null;resize=null;uiSeq++;

 $('#games').innerHTML='<button class="on" data-go="profiles" title="Spielprofil wechseln">'+modeNames[db.mode]+' ▾</button><small id="raidIdentity" aria-live="polite"></small>';
 $('#nav').innerHTML=[...menus[game],['help','Hilfe']].map(([p,l])=>`<button data-go="${p}" class="${page===p?'on':''}">${ico(p)}${l}</button>`).join('');
 $screen.className=page==='map'?'mapLayout':'';$screen.scrollTop=0;
 document.title='XPL Tarkov Companion · '+(page==='map'?(maps.find(x=>x.id===book.map)?.name||'Karte'):menus[game].find(x=>x[0]===page)[1]);
 if(page==='lager'&&['entwurf','entwurf-b','entwurf-c'].includes(marker)){
  location.replace('/look.html#'+(marker==='entwurf-c'?'c':marker==='entwurf-b'?'b':'a'));return;
 }else if(page==='sync')syncPage();else if(page==='lager')currentInventory(marker);
 else if(page==='map')mapPage(marker,estimateUntil,plan);
 else ({plan:planPage,time:timePage,diary:diaryPage,supplies:suppliesPage})[page](marker);
 if(preview)return;
 if(page==='plan'||page==='map')renderBrief(window.questSnapshot||{});
 if(location.hash!=='#'+(page==='map'?book.map:page))history.replaceState(null,'','#'+(page==='map'?book.map:page));
 persist();
}
const show=x=>$screen.innerHTML='<div class="page">'+x+'</div>';
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go,b.dataset.mark||'')});
$('#quitCompanion').onclick=()=>{
 dialog(title('Companion beenden',btn('close','Schließen','data-dismiss'))+
  '<p>Das beendet den lokalen Dienst, die Bilderkennung, laufende Abgleiche, Relay und die Drohne für alle Companion-Fenster. Tarkov bleibt geöffnet.</p>'+
  '<div class="flex"><button id="quitCancel">Abbrechen</button><button id="quitNow">Jetzt beenden</button></div><p role="status" id="quitStatus"></p>');
 const cancel=$('#quitCancel'),confirm=$('#quitNow'),status=$('#quitStatus');
 cancel.onclick=()=>$('#dialog').close();
 confirm.onclick=async()=>{
  if(leaving)return;
  confirm.disabled=cancel.disabled=true;
  leaving=true;
  status.textContent='Speichere und beende …';
  try{
   await saveChain;
   await api('shutdown',{});
   document.body.innerHTML='<main class="wait">Companion beendet. Dieses Fenster kannst du schließen.</main>';
   window.close();
  }catch(e){
   leaving=false;
   status.textContent='Beenden fehlgeschlagen. '+e.message;
   confirm.disabled=cancel.disabled=false;
  }
 };
};
const wideButton=$('#wide');
wideButton.innerHTML=ico('expand');
function browserFullscreen(){
  return !document.fullscreenElement && Math.abs(window.innerHeight-screen.height)<=2 &&
    Math.abs(window.innerWidth-screen.width)<=2;
}
function refreshFullscreenLabel(){
  const active=!!document.fullscreenElement;
  const label=active?'Vollbild verlassen':browserFullscreen()?'Fenstermodus mit F11':'Vollbild';
  wideButton.title=label+' · Browser-Vollbild mit F11 umschalten';
  wideButton.setAttribute('aria-label',label);
  wideButton.setAttribute('aria-pressed',String(active));
}
document.addEventListener('fullscreenchange',refreshFullscreenLabel);
window.addEventListener('resize',refreshFullscreenLabel);
refreshFullscreenLabel();
wideButton.onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else if(browserFullscreen())toast('Mit F11 zurück zum Fenster. Windows + Umschalt + Pfeil rechts wechselt den Bildschirm.');
    else await document.documentElement.requestFullscreen();
  }catch{toast('Browser-Vollbild mit F11 umschalten.');}
};
function clock(){$('#clock').textContent=new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}clock();setInterval(clock,10000);
window.onresize=()=>resize?.();
document.addEventListener('keydown',e=>{
 if(!book||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select')||$('#dialog').open)return;
 if(e.key==='1')go('tarkov');if(e.key==='0')$('#fit')?.click();
 if(e.key==='/'){e.preventDefault();$('input[type=search]')?.focus()}
 if(e.key==='Escape'&&page==='map')$('#fit')?.click();
});
function mapPage(marker,estimateUntil=0,plan=null){
 if(!maps.length){show(head('Lokale Installation','Karten')+'<p>Keine Karten installiert. Hinweise zur Einrichtung stehen in BUILD.md.</p><button data-go="lager">Lager öffnen</button>');return}
 const m=maps.find(a=>a.id===book.map)||maps[0];book.map=m.id;
 const categories={loot:'Fundorte',exit:'Ausgänge',quest:'Quests',poi:'Orte',own:'Eigene'};
 let side=book.side||'PMC',hidden=new Set(book.hidden||[]),selection=null,pinmode=false,zoom=1,u=.5,v=.5,scale,cx,cy,shift=null,points=[],list=[],q='';
 const refreshPoints=()=>points=[...supplyMarkers(m),...m.markers,...book.pins.filter(x=>x.map===m.id)];
 refreshPoints();
 $screen.innerHTML=`<div id="field" aria-label="Interaktive Karte von ${esc(m.name)}"><img id="terrain" alt="${esc(m.name)}" src="${m.src}" draggable="false"><div id="marks"></div>
 <div class="float mapTabs">${maps.map(a=>`<button data-go="${a.id}" class="${m===a?'on':''}">${a.name}</button>`).join('')}</div>
 <div class="compass">N<svg viewBox="0 0 32 38"><path fill="#f1ffff" d="M16 4 28 34 16 26 4 34Z"/><path fill="#559e96" d="M16 4v22l12 8Z"/></svg></div>
 <div class="float zoom">${btn('plus','Vergrößern','id="zin"')}<small id="percent"></small>${btn('minus','Verkleinern','id="zout"')}${btn('fit','Ganze Karte · 0','id="fit"')}${btn('own','Ort markieren','id="pinmode"')}</div>
 <div class="mapFooter">${urlLink('/maps/credits.html',m.author+' · CC BY-NC-SA 4.0')}</div></div>
 <aside class="side"><div><div class="eyebrow">Escape from Tarkov</div><div class="row"><h1>${m.name}</h1><div id="roles"></div></div></div>
 ${inp('mq','Ort oder Ausgang suchen')}<div class="filters" id="filters"></div><div id="focus"></div><section id="mapBrief"></section><div id="places"></div><div class="shy">Aktive Ausgänge im Raid mit zweimal O prüfen.</div></aside>`;
 const field=$('#field'),terrain=$('#terrain'),marks=$('#marks'),places=$('#places');
 let estimate=null,expiry;
 const valid=p=>(side==='Alle'||p.side===side||p.side==='Beide'||!p.side);
 let stops=Array.isArray(plan)&&plan.length>=2&&plan.length<=10?plan.map(n=>points.find(p=>valid(p)&&p.name===n)):[];
 if(stops.some(p=>!p)||new Set(stops).size!==stops.length)stops=[];
 const line=document.createElementNS('http://www.w3.org/2000/svg','svg');
 line.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 marks.before(line);
 function fitPlan(){
  const xs=stops.map(p=>p.x),ys=stops.map(p=>p.y);
  const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
  u=(Math.min(...xs)+dx/2)/m.width;v=(Math.min(...ys)+dy/2)/m.height;
  const w=field.clientWidth,h=field.clientHeight,base=Math.min((w-32)/m.width,(h-36)/m.height);
  zoom=Math.max(.65,Math.min(3,(w*.68)/(dx||1)/base,(h*.73)/(dy||1)/base));
 }
 function drawPlan(){
  line.innerHTML=stops.slice(1).map((p,i)=>{
   const a=stops[i],x=cx+a.x*scale,y=cy+a.y*scale,X=cx+p.x*scale,Y=cy+p.y*scale;
   const d='M'+x+' '+y+' L'+X+' '+Y,angle=Math.atan2(Y-y,X-x)*180/Math.PI;
   return '<path d="'+d+'" stroke="#061923" stroke-width="8" opacity=".85"/><path d="'+d+'" stroke="#66ffea" stroke-dasharray="13 8" stroke-width="4"/><path transform="translate('+((x+X)/2)+' '+((y+Y)/2)+') rotate('+angle+')" d="M-12 -11L13 0 -12 11 -7 0Z" fill="#66ffea" stroke="#09212b" stroke-width="2"/>';
  }).join('');
 }
 function position(){
  const w=field.clientWidth,h=field.clientHeight;
  scale=Math.min((w-32)/m.width,(h-36)/m.height)*zoom;
  cx=w*.5-u*m.width*scale;cy=h*.5-v*m.height*scale;
  Object.assign(terrain.style,{width:m.width*scale+'px',height:m.height*scale+'px',transform:'translate('+cx+'px,'+cy+'px)'});
  $('#percent').textContent=Math.round(100*zoom)+' %';
  const taken=[],font=parseFloat(getComputedStyle(document.documentElement).fontSize);
  const collides=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const pins=all('.pin',marks).map(b=>{const p=points[+b.dataset.i],x=cx+p.x*scale,y=cy+p.y*scale;b.style.left=x+'px';b.style.top=y+'px';return {b,p,x,y}});
  for(const {x,y} of pins)taken.push([x-.69*font,y-.69*font,x+.69*font,y+.69*font]);
  drawPlan();
  const pri=p=>stops.includes(p)?-1:p===selection?0:p.type==='own'?1:p.type==='quest'?2:p.type==='exit'?3:4;
  pins.sort((a,b)=>pri(a.p)-pri(b.p));
  for(const {b,p,x,y} of pins){
   const label=$('span',b);label.style.display='block';label.style.transform='';
   const lw=label.offsetWidth,lh=label.offsetHeight;
   const offset=font*(p===estimate?2.45:p===selection?1.17:.89);
   let best=null;
   const slots=[[-lw/2,offset],[-lw/2,-offset-lh],[offset,-lh/2],[-offset-lw,-lh/2]];
   if(stops.includes(p))slots.unshift([2.3*font,-lh/2],[-2.3*font-lw,-lh/2]);
   for(const [dx,dy] of slots){
    const rect=[x+dx-3,y+dy-2,x+dx+lw+3,y+dy+lh+2];
    if(rect[0]<2||rect[1]<0||rect[2]>w-2||rect[3]>h||taken.some(t=>collides(t,rect)))continue;
    best={dx,dy,rect};break;
   }
   if(best){label.style.transform='none';label.style.left='calc(50% + '+best.dx+'px)';label.style.top='calc(50% + '+best.dy+'px)';taken.push(best.rect)}
   else{label.style.display=p===selection?'block':'none';label.style.left='';label.style.top=''}
  }
 }
 function draw(){
  $('#roles').innerHTML=tabs([['PMC','PMC'],['Scav','Scav'],['Alle','Alle']],side,'role');
  $('#filters').innerHTML=Object.entries(categories).filter(([k])=>points.some(p=>p.type===k&&valid(p))).map(([k,l])=>`<button data-filter="${k}" class="pill ${k} ${hidden.has(k)?'':'on'}">${ico(k)}${l}</button>`).join('');
  list=points.filter(p=>valid(p)&&!hidden.has(p.type)&&(!q||norm(p.name).includes(q)||norm(p.note||'').includes(q)));
  if(stops.some(p=>!valid(p)))stops=[];
  for(const p of stops)if(!list.includes(p))list.push(p);
  if(!list.includes(selection))selection=null;
  if(selection!==estimate)estimate=null;
  const p=selection;
  $('#focus').innerHTML=p?`<div class="focuscard ${p.type}"><div class="row"><strong>${esc(p.name)}</strong>${btn('close','Auswahl lösen','id="unpick"')}</div><div class="sub">${esc(p.note||({exit:'Möglicher Ausgang · '+p.side,poi:'Orientierungspunkt',own:'Eigene Markierung'})[p.type])}</div>${p.type==='own'?'<button id="removePin">Markierung löschen</button>':''}</div>`:'';
  if(p&&p.type!=='loot')appendSupplyLink(m,p);
  marks.innerHTML=list.map(p=>`<button data-i="${points.indexOf(p)}" class="pin ${p.type} ${p===selection?'selected':''}" title="${esc(p.name)}" aria-label="${esc(p.name)}"><i>${ico(p.type)}</i><span>${esc(p.name)}</span></button>`).join('');
  if(estimate){
   const ping=$('.pin.selected',marks),label=$('span',ping);
   ping.classList.add('estimate');
   label.textContent='Hier vermutet · '+estimate.name;
   ping.setAttribute('aria-label',label.textContent);
   $('#focus .sub').textContent='Geschätzter Standort · aus dem Spielbild';
  }
  if(m.id==='customs'&&side!=='Scav'&&!p)$('#focus').insertAdjacentHTML('beforeend','<button id="watchQuest">Background Check · Taschenuhr zeigen</button>');
  const woodsPMC=m.id==='woods'&&side==='PMC';
  const tour=woodsPMC&&['Convoy','USEC Camp'].every(n=>stops.some(p=>p.name===n));
  if(woodsPMC&&!stops.length&&!p)$('#focus').insertAdjacentHTML('beforeend','<button id="woodsQuest">Search Mission · Questplan</button>');
  if(stops.length){
   stops.forEach((p,i)=>{
    const b=marks.querySelector('[data-i="'+points.indexOf(p)+'"]'),label=$('span',b);
    b.classList.add('planPin');
    if(!i&&!tour)b.classList.add('selected','estimate');
    const text=(i===stops.length-1&&p.type==='exit'?'Geplanter Ausgang · ':tour?'Ziel '+(i+1)+' · ':i===0?'Start · ':i===stops.length-1?'Ziel · ':'Stopp · ')+p.name;
    label.textContent=text;b.setAttribute('aria-label',text);
    if(i||tour)$('i',b).textContent=String(i+1);
   });
   $('#focus').insertAdjacentHTML('afterbegin','<div class="focuscard"><div class="row"><strong>Geplante Route</strong>'+btn('close','Route ausblenden','id="clearPlan"')+'</div><div class="sub">'+stops.map(p=>esc(p.name)).join(' → ')+'</div><button id="fitPlan">Ganze Route zeigen</button></div>');
  }
  if(tour)$('#focus .focuscard').insertAdjacentHTML('beforeend',(stops.length===2?'<button id="reverseTour">Reihenfolge drehen</button>':'')+'<div class="sub">Search Mission · Konvoi und Camp besuchen. Im USEC Camp auch Rough Tarkov prüfen.</div>');
  if(woodsPMC)$('#focus').insertAdjacentHTML('beforeend','<div class="focuscard"><strong>Ausgang prüfen · zweimal O</strong><div class="sub">Nur Ausgänge dieser Runde einplanen. Vor Ort auf den Ausstiegs-Countdown achten.</div></div>');
  const prev=places.scrollTop;
  places.innerHTML=Object.entries(categories).map(([k,l])=>{
   const a=list.filter(p=>p.type===k).sort((a,b)=>a.name.localeCompare(b.name,'de'));
   return a.length?`<h3>${l} · ${a.length}</h3>`+a.map(p=>`<button class="place ${k} ${p===selection?'selected':''}" data-i="${points.indexOf(p)}">${ico(p.type)}${esc(p.name)}<small>${esc(p.side==='Beide'?'Alle':p.side)}</small></button>`).join(''):''
  }).join('')||'<div class="wait">Kein Treffer. Filter und Rolle prüfen.</div>';
  places.scrollTop=prev;position();
 }
 function select(p){selection=p;zoom=Math.max(zoom,2.15);u=p.x/m.width;v=p.y/m.height;draw()}
 function store(){book.hidden=[...hidden];book.side=side;persist()}
 function reset(){selection=null;zoom=1;u=v=.5;q='';$('#mq').value='';setPin(false);draw()}
 function scaleBy(f,x=field.clientWidth/2,y=field.clientHeight/2){
  const next=Math.min(8,Math.max(.65,zoom*f));
  u+=(x-field.clientWidth/2)*(1-zoom/next)/(scale*m.width);v+=(y-field.clientHeight/2)*(1-zoom/next)/(scale*m.height);
  zoom=next;u=Math.max(0,Math.min(1,u));v=Math.max(0,Math.min(1,v));position()
 }
 function setPin(b){pinmode=b;$('#pinmode').classList.toggle('on',b);field.classList.toggle('pinning',b);if(b)toast('Klicke auf die Stelle, die du markieren möchtest.')}
 $('#mq').oninput=e=>{q=norm(e.target.value);draw()};$('#mq').onkeydown=e=>{if(e.key==='Enter'&&list.length)select(list[0])};
 $('#zin').onclick=()=>scaleBy(1.35);$('#zout').onclick=()=>scaleBy(1/1.35);$('#fit').onclick=reset;$('#pinmode').onclick=()=>setPin(!pinmode);
 function clicked(e){
   if(page!=='map')return;
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.i!=null)select(points[+b.dataset.i]);
   if(b.dataset.role){side=b.dataset.role;store();draw()}
   if(b.dataset.filter){const t=b.dataset.filter;if(hidden.has(t))hidden.delete(t);else hidden.add(t);store();draw()}
   if(b.id==='unpick'){selection=null;draw()}
   if(b.id==='fitPlan'){fitPlan();position()}
   if(b.id==='watchQuest'){
    const watch=points.find(p=>p.name==='Bronzene Taschenuhr');
    if(watch){hidden.delete('quest');q='';$('#mq').value='';select(watch)}
   }
   if(b.id==='woodsQuest'){
    const route=['Convoy','USEC Camp'].map(n=>points.find(p=>valid(p)&&p.name===n));
    if(route.every(Boolean)){stops=route;selection=null;fitPlan();draw()}
   }
   if(b.id==='reverseTour'){stops.reverse();draw()}
   if(b.id==='clearPlan'){stops=[];sessionStorage.setItem('hiddenRoute',lastCmd);reset()}
   if(b.id==='removePin'){book.pins=book.pins.filter(a=>a!==selection);selection=null;refreshPoints();persist();draw()}
 }
 $screen.addEventListener('click',clicked);teardown=()=>{clearTimeout(expiry);$screen.removeEventListener('click',clicked)};
 field.onwheel=e=>{e.preventDefault();const r=field.getBoundingClientRect();scaleBy(Math.exp(-Math.sign(e.deltaY)*.19),e.clientX-r.left,e.clientY-r.top)};
 field.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('button,a,.float'))return;
  const r=field.getBoundingClientRect();
  if(pinmode){
   const x=(e.clientX-r.left-cx)/scale,y=(e.clientY-r.top-cy)/scale;
   if(x<0||x>m.width||y<0||y>m.height)return toast('Bitte innerhalb der Karte markieren.');
   setPin(false);
   dialog(title('Eigene Markierung',btn('close','Schließen','data-dismiss'))+'<form id="pinform" class="add"><input maxlength="45" required autofocus placeholder="Name des Ortes"><button class="primary">Speichern</button></form>');
   $('#pinform').onsubmit=ev=>{ev.preventDefault();const name=$('#pinform input').value.trim();if(!name)return;const obj={map:m.id,name,x,y,type:'own',side:'Beide'};book.pins.push(obj);hidden.delete('own');q='';$('#mq').value='';store();refreshPoints();selection=obj;draw();$('#dialog').close()};return
  }
  shift={x:e.clientX,y:e.clientY,u,v};field.setPointerCapture(e.pointerId);field.classList.add('drag')
 };
 let raf=0;
 field.onpointermove=e=>{if(!shift)return;u=Math.max(0,Math.min(1,shift.u-(e.clientX-shift.x)/(m.width*scale)));v=Math.max(0,Math.min(1,shift.v-(e.clientY-shift.y)/(m.height*scale)));if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(field.isConnected)position()})};
 field.onpointerup=field.onpointercancel=()=>{shift=null;field.classList.remove('drag')};
 resize=position;
 const chosen=marker&&(points.find(p=>norm(p.name)===norm(marker))||(!estimateUntil&&points.find(p=>norm(p.name).includes(norm(marker)))));
 if(chosen&&estimateUntil>Date.now()){
  estimate=chosen;
  expiry=setTimeout(()=>{if(estimate){estimate=null;selection=null;draw()}},estimateUntil-Date.now());
 }
 if(stops.length){fitPlan();draw()}
 else if(chosen){hidden.delete(chosen.type);if(!valid(chosen))side='Alle';select(chosen)}else{draw();if(marker)toast('Ort auf dieser Karte nicht gefunden.')}
 document.fonts.ready.then(()=>{if(field.isConnected)position()})
}


function planPage(){
 show(head('Automatischer Abgleich','Aufgaben','<button data-go="supplies">Benötigte Items</button><button data-go="sync">Abgleichen</button>')+
 '<div class="tools qSwitch"><button id="qMine" aria-pressed="true">Meine Aufgaben</button><button id="qAll" aria-pressed="false">Katalog · '+catalogRows.length+'</button></div>'+
 '<section class="card" id="qPersonal"><div id="planBrief"></div></section><section id="qLibrary" hidden></section>');
 mountQuestLibrary();
}
const median=a=>{const b=a.filter(n=>n!=null).sort((x,y)=>x-y),n=b.length;return n?(b[Math.floor(n/2)]+b[Math.floor((n-1)/2)])/2:null};
function timePage(){
 const a=db.raids,ok=a.filter(x=>x.status==='Gestartet');
 show(head('Escape from Tarkov','Ladezeiten',tabs([['Alle','Alle'],['PMC','PMC'],['Scav','Scav']],book.rf||'Alle','rf'))+
 stats(['PMC','Scav'].map(r=>{const g=ok.filter(x=>x.role===r);return ['Median · '+r,dur(median(g.map(x=>x.seconds))),g.length+' Spielstarts']}).concat([['Gestartet',ok.length,'von '+a.length+' Suchen'],['Verbindung verloren',a.filter(x=>x.status==='Verbindung verloren').length,'vor dem Spielstart']]))+
 `<section class="card">${title('Raid-Verlauf','<small>Minuten und Sekunden</small>')}<div id="raids"></div></section><p class="hint">„Gesamt“ misst von der Suche bis zum Spielstart oder Abbruch. Karte und Sitzung laden parallel. „Objekte“ misst die Zeit, bis nach beiden Schritten die Objektvorbereitung endet. Die Rollen folgen den zwei von dir bestätigten Vergleichsrunden. Unbekannte Profile bleiben offen.</p>`);
 all('[data-rf]').forEach(b=>b.onclick=()=>{book.rf=b.dataset.rf;persist();timePage()});raidRows()
}
function raidRows(){
 const r=db.raids.filter(x=>!book.rf||book.rf==='Alle'||x.role===book.rf);
 $('#raids').innerHTML=r.length?grid(['Beginn','Karte','Rolle','Suche','Karte bereit','Sitzung bereit','Objekte','Gesamt','Status'],r.map(x=>[dt(x.date),esc(x.map),x.role,dur(x.search),dur(x.location),dur(x.session),dur(x.status==='Gestartet'?x.objects:null),`<b class="${(x.seconds||x.elapsed)>480?'orange':''}">${dur(x.seconds??x.elapsed)}</b>`,`<span class="${x.status==='Gestartet'?'win':x.status==='Verbindung verloren'?'negative':'muted'}">${x.status}</span>`])):'<div class="wait">Noch keine passenden Ladeprotokolle.</div>';
}
function command(c){
 if(!c?.id||c.id===lastCmd)return false;
 lastCmd=c.id;localStorage.setItem('lastCmd',lastCmd);
 if(['PMC','Scav','Alle'].includes(c.side))book.side=c.side;
 if($('#dialog').open)$('#dialog').close();go(c.to,c.marker,c.estimateUntil,c.routeUntil>Date.now()?c.route:null);return true
}
async function tick(){
 if(leaving){setTimeout(tick,2200);return}
 try{
  const d=await api('tick');
  if(d.mode!==db.mode)return location.reload();
  const raidsUpdated=JSON.stringify(db.raids)!==JSON.stringify(d.raids);
  Object.assign(db,d);
  $('#sync').textContent='Lokal';$('#sync').classList.remove('off');
  if(command(d.view))return;
  followRaid(d.raids?.[0]);
  if(page==='time'&&raidsUpdated)timePage();
 }catch{$('#sync').textContent='Offline';$('#sync').classList.add('off')}
 finally{setTimeout(tick,2200)}
}
async function init(){
 await loadHideoutCatalog();
 [db,maps,lootData]=await Promise.all([api('start'),fetch('/maps/index.json').then(r=>r.json()),fetch('/loot.json').then(r=>r.json()).catch(()=>({}))]);
 const profileInfo=await api('profiles').catch(()=>({}));setupSeason(profileInfo.currentSeason);
 if(profileInfo.productVersion)document.body.dataset.productVersion=profileInfo.productVersion;
 if(!modeNames[db.mode]&&/^season-[1-9][0-9]{0,2}$/.test(db.mode))modeNames[db.mode]='Archiv '+db.mode.slice(7);
 lastCmd=localStorage.getItem('lastCmd')||'';
 book={sightPaused:false,page:maps.length?'map':'lager',map:'woods',side:'PMC',pins:[],shop:[],quests:[],...db.book};
 const savedTasks=await fetch('/task-roster.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 mergeTaskRoster(book,savedTasks);
 // Retire the exclusive Hideout scan without touching levels or notes.
 book.hideoutRequest="";
 book.wants??={};installReader();if(typeof installActivity==='function')installActivity();if(typeof installSight==="function")installSight();
 const dest=location.hash.slice(1)||book.page;
 if(!command(db.view)){
  const resume=db.view?.estimateUntil>Date.now()&&db.view.to===dest&&book.map===dest;
  if(db.view?.routeUntil>Date.now()&&db.view.to===dest&&sessionStorage.getItem('hiddenRoute')!==db.view.id)go(dest,'',0,db.view.route);
  else if(resume)go(dest,db.view.marker,db.view.estimateUntil);else go(dest);
 }
 tick();
 installGuide();
}
window.addEventListener('hashchange',()=>{if(book)go(location.hash.slice(1))});
init().catch(e=>{$screen.innerHTML='<div class="wait">Lokale Daten konnten nicht geladen werden. Bitte den Companion erneut öffnen.</div>';console.error(e)});







