'use strict';
async function inventoryPage(query=''){
 const seq=uiSeq;
 show(head('Escape from Tarkov','Lager')+'<p class="hint">Bestand wird geladen …</p>');
 let data;
 try {
  const res=await fetch('/bestand.json');
  if(!res.ok) throw Error();
  data=await res.json();
 }catch{
  if(seq===uiSeq)show(head('Escape from Tarkov','Lager')+'<p>Das lokale Register konnte nicht geladen werden.</p><button data-go="lager">Erneut laden</button>');
  return;
 }
 if(seq!==uiSeq)return;
 const {date,junk,groups,aliases}=data, stock=[];
 const coord=(x,y)=>String.fromCharCode(64+x)+y;
 const box=new Map();
 for(const [name,x,y] of junk){
  if(!box.has(name))box.set(name,[]);
  box.get(name).push(coord(x,y));
 }
 for(const [name,positions] of box)stock.push({name,qty:positions.length,group:'Junkbox',place:positions.join(' · ')});
 for(const [group,place,items] of groups)for(const [name,qty] of Object.entries(items))stock.push({group,place,name,qty});
 const cats=['Alle',...new Set(stock.map(s=>s.group))];
 const cells=junk.reduce((n,[,,,w,h])=>n+w*h,0);
 show(head('Tarkov  /  Sichtprüfung vom '+esc(date),'Lagerbestand',
  inp('stockSearch','Name oder Behälter')+'<button data-go="sync">Sync</button><button id="resOpen">Reserve &amp; FiR</button><button data-go="supplies">Fundliste</button>')+
  '<div id="resBar"></div>'+
  '<p class="stockNote">Die Mengen zeigen den sichtbaren Mindestbestand zum Aufnahmezeitpunkt. Geschlossene Behälter sind nur teilweise erfasst. Neue Sichtungen und geprüfte Mengen stehen unter Sync.</p><details id="verifiedStock"><summary>Geprüftes Register · '+Object.keys(book.syncStock||{}).length+' Einträge</summary>'+Object.entries(book.syncStock||{}).map(([k,v])=>'<p>'+esc(k.replace('|',' · '))+' · '+esc(v.qty)+' × · '+esc(dt(v.at*1000,true))+'</p>').join('')+'</details>'+
  '<div class="stockLayout"><section class="card boxPanel">'+title('Lucky Scav Junkbox','<small>'+cells+' / 196 Felder</small>')+
  '<div class="boxGrid" id="junkLayout"></div><div id="picked" role="status"></div></section>'+
  '<section class="card stockPanel"><div id="stockTabs"></div><div class="row stockCaption"><b id="stockSummary" aria-live="polite"></b><button id="clearStock">Zurücksetzen</button></div><div id="stockRows"></div></section></div>');
 const axis=Array.from({length:14},(_,i)=>'<span style="grid-area:1 / '+(i+2)+'">'+String.fromCharCode(65+i)+'</span><span style="grid-area:'+(i+2)+' / 1">'+(i+1)+'</span>').join('');
 const square=(name,x,y,w,h)=>`<button data-square="${esc(name)}" title="${esc(name)} · ${coord(x,y)}" aria-label="${esc(name)}, ${coord(x,y)}" style="grid-column:${x+1} / span ${w};grid-row:${y+1} / span ${h}"><span>${esc(name)}</span></button>`;
 $('#junkLayout').innerHTML=axis+junk.map(i=>square(...i)).join('');
 let cat='Alle',pick='',order='qty';
 const input=$('#stockSearch');input.value=query;
 function draw(reset=true){
  const q=norm(input.value);
  const rows=stock.filter(s=>(cat==='Alle'||s.group===cat)&&(!q||[s.name,s.group,aliases[s.name]||'',s.place].some(v=>norm(v).includes(q))));
  const byName=(a,b)=>a.name.localeCompare(b.name,'de');
  rows.sort(order==='qty'?(a,b)=>b.qty-a.qty||byName(a,b):byName);
  const names=new Set(rows.map(r=>r.name)), found=new Set(rows.filter(s=>s.group==='Junkbox').map(s=>s.name));
  if(!names.has(pick))pick='';
  $('#stockTabs').innerHTML=cats.map(c=>`<button data-cat="${esc(c)}" aria-pressed="${cat===c}">${esc(c)}</button>`).join('');
  $('#stockSummary').textContent=names.size+(names.size===1?' Art':' Arten')+' · '+rows.reduce((a,b)=>a+b.qty,0)+' Stück';
  const list=$('#stockRows'),top=list.scrollTop;
  list.innerHTML=rows.length?`<div class="stockLine stockHead"><button data-sortby="name">Name${order==='name'?' ↑':''}</button><button data-sortby="qty">Anzahl${order==='qty'?' ↓':''}</button><span>Ablage</span></div>`+rows.map(r=>`<button class="stockLine" data-entry="${esc(r.name)}" aria-pressed="${pick===r.name}"><b>${esc(r.name)}</b><strong>${r.qty}</strong><span>${r.group==='Junkbox'?'Box · ':''}${esc(r.place)}</span></button>`).join(''):'<p class="hint">Kein Eintrag in dieser Auswahl. Weitere Bestände sind möglich.</p>';
  list.scrollTop=reset?0:top;
  for(const b of all('[data-square]')){
   const on=pick?b.dataset.square===pick:found.has(b.dataset.square);
   b.classList.toggle('fade',!on);
   b.setAttribute('aria-pressed',String(on&&!!(pick||q)));
  }
  $('#picked').textContent=pick?pick+' · '+(box.has(pick)?'Junkbox '+box.get(pick).join(' · '):'Kein Eintrag in der Junkbox'):junk.length+' Gegenstände · Wähle ein Fach oder einen Listeneintrag, um alle Exemplare zu markieren.';
 }
 input.oninput=()=>{pick='';draw()};
 $('#clearStock').onclick=()=>{input.value='';cat='Alle';pick='';order='qty';draw()};
 $('#stockTabs').onclick=e=>{const b=e.target.closest('[data-cat]');if(b){cat=b.dataset.cat;pick='';draw()}};
 $('#stockRows').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.sortby){order=b.dataset.sortby;draw();return}
  pick=pick===b.dataset.entry?'':b.dataset.entry;draw(false);
 };
 $('#junkLayout').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  pick=pick===b.dataset.square?'':b.dataset.square;input.value='';cat='Alle';draw();
  const chosen=$('#stockRows [aria-pressed="true"]');
  if(chosen)$('#stockRows').scrollTop=Math.max(0,chosen.offsetTop-chosen.offsetHeight*1.5);
 };
 setupReserve(box,date,aliases);
 draw();
}

// Status bezieht sich nur auf die fotografierte Junkbox.
function reserveStatus(q,entry={},minimum=2){
 const {fir,need,needFir}=entry;
 if(q<=minimum)return 'Reserve';
 if(need!=null && q<=need)return 'Bedarf';
 if(fir==null||need==null||needFir==null)return 'Prüfen';
 const extra=Math.min(q-Math.max(minimum,need),q-fir);
 if(needFir>fir||extra<=0)return 'Bedarf';
 return 'Prüfen · '+extra+' ohne FiR';
}
async function setupReserve(box,date,aliases,current=false){
 const scope=current?'Lager':'Junkbox';
 const bar=$('#resBar'),open=$('#resOpen');
 let ref;
 try{const r=await fetch('/reserve.json');if(!r.ok)throw Error();ref=await r.json()}
 catch{ref={minimum:2,items:{},source:'https://tarkov.aquapado.com/guide/en/items/'}}
 if(!bar.isConnected)return;
 const min=ref.minimum, rows=[...box].map(([name,slots])=>({name,slots,q:slots.length}));
 const read=r=>{const e=book.junkReserve?.[r.name];return e?.date===date&&e.qty===r.q&&e.slots===r.slots.join(',')?e:{}};
 const state=r=>reserveStatus(r.q,read(r),min);
 const pending=r=>read(r).fir==null;
 function summary(){
  const n=rows.filter(r=>r.q<=min).length;
  bar.innerHTML='<button id="resOnly">'+scope+' · '+n+' von '+rows.length+' Sorten mit höchstens '+min+' Stück</button><button id="resAbove">'+(rows.length-n)+' über Reserve</button><button id="resUnknown">FiR ungeprüft · '+rows.filter(pending).length+'</button>';
  bar.querySelector('#resOnly').onclick=()=>browse('low');
  bar.querySelector('#resAbove').onclick=()=>browse('above');
  bar.querySelector('#resUnknown').onclick=()=>browse('unknown');
 }
 function browse(filter='all',query=''){
  dialog('<div class="reserve">'+title(scope+' · Reserve &amp; FiR','<button data-dismiss>Schließen</button>')+
   '<p>Stand '+esc(date)+' · Mindestens zwei behalten. Alle bestätigten Raid-Funde bleiben geschützt. Mehr als zwei bedeutet nur prüfen.</p>'+
   '<div class="resTools"><input type="search" id="resQ" placeholder="Name oder Fach" aria-label="Name oder Fach"><select id="resFilter" aria-label="Bestand filtern"><option value="all">Alle Sorten</option><option value="low">Bis zwei</option><option value="above">Über zwei</option><option value="unknown">FiR ungeprüft</option><option value="fir">Mit FiR</option></select></div>'+
   '<div id="resList"></div><p>FiR = Found in Raid. Eine Zeile öffnet die Prüfung. Tagesaufgaben wechseln. Keine automatischen Verkäufe.</p>'+
   urlLink(ref.source,'Quest- und Ausbauzahlen · PvP')+' · '+urlLink('https://escapefromtarkov.fandom.com/wiki/Quests#Operational_tasks','Dailys im Wiki')+'</div>');
  const search=$('#resQ'),select=$('#resFilter'),list=$('#resList');
  search.value=query;select.value=filter;
  function update(){
   const match={all:r=>true,above:r=>r.q>min,low:r=>r.q<=min,unknown:pending,fir:r=>read(r).fir>0}[select.value];
   const hits=rows.filter(r=>match(r)&&norm([r.name,aliases[r.name],...r.slots].join(' ')).includes(norm(search.value))).sort((a,b)=>b.q-a.q||a.name.localeCompare(b.name));
   list.innerHTML='<div class="resItem resHead"><span>Artikel · '+hits.length+'</span><span>Stück</span><span>FiR</span><span>Status</span></div>'+hits.map(r=>'<button class="resItem" data-res="'+esc(r.name)+'"><b>'+esc(r.name)+'</b><span>'+r.q+'</span><span>'+(read(r).fir??'offen')+'</span><strong>'+state(r)+'</strong></button>').join('')+(hits.length?'':'<p>Keine Treffer</p>');
  }
  search.oninput=select.onchange=update;
  list.onclick=e=>{const b=e.target.closest('[data-res]');if(b)edit(rows.find(r=>r.name===b.dataset.res),select.value,search.value)};
  update();
 }
 function edit(r,filter,query){
  const old=read(r),v=ref.items[r.name];
  const field=(key,label,max)=>'<label>'+label+'<input type="number" min="0" step="1" max="'+max+'" id="jr'+key+'" placeholder="Ungeprüft" value="'+(old[key]??'')+'"></label>';
  dialog('<div class="reserve">'+title(esc(r.name)+' · '+r.q+' Stück','<button data-dismiss>Schließen</button>')+
   '<p>'+esc([...new Set(r.slots)].join(' · '))+' · Aufnahme vom '+esc(date)+'</p>'+
   (v?'<p>Gesamtbedarf PvP · '+esc(ref.checked)+'<br>Feste Quests '+v[0]+' (davon '+v[1]+' FiR) · Ausbau '+v[2]+' (davon '+v[3]+' FiR). Wahlabgaben und Dailys zusätzlich prüfen.</p>':'<p>Kein geprüfter Referenzwert hinterlegt. Der Bedarf ist offen.</p>')+
   '<form id="resForm">'+field('fir','Mit FiR-Häkchen im Bestand',r.q)+field('need','Noch benötigt für Quests, Ausbau und Dailys zusammen',9999)+field('needFir','Davon zwingend FiR',9999)+
   '<p>Leer bedeutet ungeprüft. Nur bei bestätigtem Nullbestand oder Nullbedarf eine 0 eintragen. Die Zweierreserve gilt immer.</p><div id="resError" role="alert"></div><div class="resTools"><button type="button" id="resBack">Zurück</button><button type="submit">Lokal speichern</button></div></form></div>');
  $('#resBack').onclick=()=>browse(filter,query);
  $('#resForm').onsubmit=async e=>{
   e.preventDefault();
   const val=k=>$('#jr'+k).value===''?null:$('#jr'+k).valueAsNumber;
   const fir=val('fir'),need=val('need'),needFir=val('needFir'),err=$('#resError');
   if(needFir!=null&&(need==null||needFir>need)){err.textContent='Der FiR-Bedarf muss im Gesamtbedarf enthalten sein.';return}
   book.junkReserve??={};
   book.junkReserve[r.name]={date,qty:r.q,slots:r.slots.join(','),fir,need,needFir,checked:new Date().toISOString()};
   const form=e.target;form.querySelector('[type=submit]').disabled=true;
   const snap=structuredClone(book);
   const save=saveChain.then(()=>api('book',snap));saveChain=save.catch(()=>{});
   try{await save;summary();if(form.isConnected&&$('#dialog').open)browse(filter,query)}
   catch{book.junkReserve[r.name]=old;err.textContent='Speichern fehlgeschlagen. Bitte erneut versuchen.';form.querySelector('[type=submit]').disabled=false}
  };
 }
 open.onclick=()=>browse();summary();
}
if(typeof module!=='undefined' && module.exports)module.exports={reserveStatus};

function latestStock(source,checked){
 const sync=source.stockSync||{},areas=sync.manual?.areas||{},out=new Map();
 for(const [side,area] of Object.entries(areas))for(const [name,qty] of Object.entries(area.items||{}))out.set(side+'|'+name,{qty,at:area.at});
 for(const [key,row] of Object.entries(sync.latest||{})){
  const area=areas[key.split('|')[0]];
  if(!area||row.at>area.at)out.set(key,row)
 }
 for(const [key,row] of Object.entries(checked||{})){
  const prev=out.get(key),area=areas[key.split('|')[0]];
  if(row.at>=(prev?.at||area?.at||0))out.set(key,{...row,verified:true});
  else if(prev&&prev.qty===row.qty)prev.verified=true
 }
 return [...out].map(([key,row])=>{const [side,name]=key.split('|');return {...row,key,side,name}})
}
function labSummary(p){
 if(p.space)return 'TEST · '+p.label+' · '+p.used+' von '+p.capacity+' simulierten Plätzen · '+(p.used>p.capacity?(p.used-p.capacity)+' über Kapazität':(p.capacity-p.used)+' frei');
 if(p.unitsOnly)return 'TEST · '+p.label+' · '+p.used+' Stück · '+Object.keys(p.items).length+' Arten';
 return 'TEST · '+p.label+' · '+p.used+'/'+p.capacity+' Felder belegt · '+(p.capacity-p.used)+' frei · '+p.missing+' fehlen · '+p.extra+' zu viel';
}
async function currentInventory(query=''){
 const seq=uiSeq;
 let profile=null,profiles=[],catalog={},snap={},last='',filter='Alle',busy=false;
 show(head('Tarkov  /  Logistik','Lager',inp('stockSearch','Artikel suchen')+'<button id="caseBack">Kistenansicht</button>'+'<button id="resOpen">Reserve &amp; FiR</button><button data-go="supplies">Fundliste</button><button data-go="sync" class="primary">Sync</button>')+
 '<div id="cases" hidden></div><div id="stockNow"></div><div class="row nowToolbar"><div id="nowTabs"></div><div id="nowHint" class="hint"></div></div><div id="resBar" hidden></div><div id="nowGrid"></div>');
 const cases=typeof fieldCases==='function'?fieldCases($('#cases'),editQuantity):null;
 const layout=active=>{
  $('#cases').hidden=!active;$('#cases').closest('.page').classList.toggle('fieldMode',active);
  $screen.scrollTop=0;
 };
 if(cases){
  $('#caseBack').onclick=()=>{filter='Alle';layout(true);draw()};
  $('#caseList').onclick=()=>layout(false);
  layout(true)
 }else $('#caseBack').hidden=true;
 $('#stockSearch').value=query;
 try{const res=await fetch('/bestand.json');if(res.ok)catalog=await res.json()}catch{}
 if(seq!==uiSeq)return;
 const band=document.createElement('section');
 band.id='stockEnvironment';
 band.setAttribute('aria-label','Lagerumgebung');
 band.innerHTML='<strong role="status">Echtbestand</strong><span>Lokales Lager</span><label for="lab">Testmodus</label><select id="lab" aria-label="Lagerumgebung wechseln"><option value="">Aus · Echtbestand</option></select><button hidden>Test beenden</button>';
 $('.shell').before(band);
 const lab=$('#lab'),exit=band.querySelector('button');
 band.hidden=!isDev();
 exit.onclick=()=>{lab.value='';lab.onchange();lab.focus()};
 fetch('/lager-tests.json').then(r=>r.ok?r.json():[]).catch(()=>[]).then(data=>{
  if(!Array.isArray(data))data=[];
  if(seq!==uiSeq)return;
  profiles=data.concat(demoStock(),spaceScenarios());
  profiles.forEach((p,i)=>lab.add(new Option('Test · '+p.label,String(i))));
  const requested=window.demoNext||sessionStorage.getItem('demoShelf:'+db.mode);window.demoNext=null;
  if(isDev()&&requested){const idx=profiles.findIndex(p=>p.label===requested);if(idx>=0){lab.value=String(idx);lab.onchange()}}
 }).catch(()=>lab.title='Testprofile nicht verfügbar');
 lab.onchange=()=>{
  profile=lab.value===''?null:profiles[+lab.value];
  if(profile)sessionStorage.setItem('demoShelf:'+db.mode,profile.label);
  else sessionStorage.removeItem('demoShelf:'+db.mode);
  filter='Alle';$('#stockSearch').value='';
  $('#resOpen').disabled=!!profile;
  band.classList.toggle('simulation',!!profile);
  band.querySelector('strong').textContent=profile?'Testmodus · '+profile.label:'Echtbestand';
  band.querySelector('span').textContent=profile?'Simuliertes Lager · schreibgeschützt':'Lokales Lager';
  band.querySelector('label').textContent=profile?'Profil wechseln':'Testmodus';
  exit.hidden=!profile;
  $('#stockSearch').closest('.tools').querySelectorAll('[data-go]').forEach(b=>b.disabled=!!profile);
  update()
 };
 const groups=new Map();
 for(const [category,,items] of catalog.groups||[])for(const name of Object.keys(items))groups.set(name,category);
 const group=n=>['Proviant','Medizin','Material','Rucksäcke'][shelfGroup(n)]||groups.get(n)||(['AFAK','Propital','Splint','Car medkit'].includes(n)?'Medizin':'Material');
 let entries=[];
 function draw(){
  cases?.search($('#stockSearch').value);
  const area=snap.stockSync?.manual?.areas?.Lager;
  const q=norm($('#stockSearch').value);
  const view=entries.filter(t=>(filter==='Alle'||filter===t.group||filter===t.side||filter==='Ungeprüft'&&!t.verified)&&norm(t.name+' '+(catalog.aliases?.[t.name]||'')).includes(q));
  const sections=[...new Set(entries.map(t=>t.group))].sort();
  $('#stockNow').innerHTML='<div><strong>'+new Set(entries.filter(r=>r.qty).map(r=>r.name)).size+'</strong> Artikelarten</div><div><strong>'+entries.filter(t=>t.verified).length+'</strong> Mengen bestätigt</div><div>'+(area?'Abgleich · '+esc(dt(area.at*1000))+' · '+area.frames+' Ansichten · '+area.gaps+' unsichere Übergänge':'Hintergrundsichtungen')+'</div>';
  if(profile)$('#stockNow').textContent=labSummary(profile);
  $('#nowTabs').innerHTML=tabs(['Alle',...sections,...(entries.some(r=>r.side==='Junkbox')?['Junkbox']:[]),'Ungeprüft'].map(n=>[n,n]),filter,'nowgroup');
  $('#nowHint').textContent='≈ gelesen · ✓ bestätigt · fehlende Treffer bleiben offen';
  if(profile)$('#nowHint').textContent='Simulation · ein Feld pro Objekt · schreibgeschützt';
  $('#nowGrid').innerHTML=sections.map(cat=>{
   const a=view.filter(t=>t.group===cat).sort((a,b)=>a.name.localeCompare(b.name,'de'));
   if(!a.length)return '';
   return '<section class="card">'+title(esc(cat),'<small>'+a.length+'</small>')+a.map(t=>'<button class="nowItem" data-stockkey="'+esc(t.key)+'"><span>'+(typeof medicalIcons!=='undefined'&&medicalIcons.has(shelfName(t.name))?'<img class="medThumb" alt="" src="'+medicalIcons.get(shelfName(t.name))+'">':'')+esc(t.name)+'</span><small>'+esc(t.side)+'</small><b class="'+(t.verified?'confirmed':'')+'">'+(t.verified?'✓ ':'≈ ')+t.qty+'</b></button>').join('')+'</section>'
  }).join('')||'<p class="hint">'+(profile&&!entries.length?'Leeres Testlager':entries.length?'Keine Treffer für diesen Filter.':'Noch keine aktuelle Sichtung. Unter Sync kannst du den ersten Durchlauf starten.')+'</p>';
 }
 function update(){
  const source=profile?{profile,stockSync:{manual:{areas:{Lager:profile}}}}:snap;
  entries=latestStock(source,profile?{}:book.syncStock).map(t=>({...t,group:group(t.name)}));
  cases?.update(entries,source,catalog.aliases);
  if(profile){draw();return}
  const box=new Map();
  for(const t of entries)if(t.qty>0){const slots=box.get(t.name)||[];for(let j=0;j<t.qty;j++)slots.push(t.side);box.set(t.name,slots)}
  setupReserve(box,dt((snap.stockSync?.manual?.areas?.Lager?.at||Date.now()/1000)*1000,true),catalog.aliases||{},true);
  draw()
 }
 $('#nowTabs').onclick=e=>{const b=e.target.closest('[data-nowgroup]');if(b){filter=b.dataset.nowgroup;draw()}};
 $('#stockSearch').oninput=draw;
 $('#nowGrid').onclick=e=>{
  const b=e.target.closest('[data-stockkey]');if(!b)return;
  const t=entries.find(x=>x.key===b.dataset.stockkey);if(t)editQuantity(t);
 };
 function editQuantity(t){
  if(profile){toast('Testbestand · '+t.name+' × '+t.qty);return}
  dialog(title(esc(t.name),btn('close','Schließen','data-dismiss'))+'<form id="actualQty" class="vstack spaced"><label>'+esc(t.side)+' · Stückzahl <input type="number" min="0" max="9999" step="1" required value="'+t.qty+'"></label><p class="hint">Nur eine überprüfte Menge bestätigen. FiR separat prüfen.</p><button class="primary">Menge bestätigen</button></form>');
  $('#actualQty').onsubmit=async ev=>{
   ev.preventDefault();const qty=$('#actualQty input').valueAsNumber;if(!Number.isInteger(qty)||qty<0||qty>9999)return;
   const before=book.syncStock;book.syncStock={...before,[t.key]:{qty,at:Math.floor(Date.now()/1000)}};
   const snapshot=structuredClone(book),save=saveChain.then(()=>api('book',snapshot));saveChain=save.catch(()=>{});
   try{await save;$('#dialog').close();if(seq===uiSeq)update()}catch{book.syncStock=before;toast('Speichern fehlgeschlagen.')}
  }
 };
 async function poll(){
  if(profile||busy||seq!==uiSeq||$('#dialog').open)return;busy=true;
  try{const resp=await fetch('/sight.json',{cache:'no-store'});if(!resp.ok)throw Error();const next=await resp.json();if(profile||seq!==uiSeq)return;
   const stamp=JSON.stringify(next.stockSync||{});if(last!==stamp){snap=next;last=stamp;update()}
  }catch{if(!profile&&seq===uiSeq){if(!last)update();cases?.warn();$('#nowHint').textContent='Abgleich nicht erreichbar · Daten können veraltet sein'}}finally{busy=false}
 }
 const timer=setInterval(poll,2500);teardown=()=>{clearInterval(timer);band.remove();cases?.destroy()};await poll()
}

