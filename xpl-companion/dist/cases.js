'use strict';
function fieldCases(root,editQuantity){
 const labels=['Proviant','Medizin','Material','Taschen'],codes=['01','02','03','04'];
 const sections=['Waffenkoffer','Magazinkoffer','Munitionskiste'];
 const symbols=['M4 10h16a8 8 0 0 1-16 0ZM8 20h8M9 7V4m6 3V4','M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z','M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M7 5l9 5','M5 21V9a7 7 0 0 1 14 0v12ZM8 21v-7h8v7M9 9h6'];
 let focus=-1,art={},rows=[],snapshot={},aliases={},query='',warnings='',extraOnly=false;
 const q=s=>root.querySelector(s);
 root.innerHTML='<div class="caseHead"><h1>Lager</h1><div id="caseCount"></div><div class="caseModes"><button id="caseLibrary">Kisten</button><button id="roomToggle" hidden>3D-Raum</button><button id="caseExtra">Über Reserve</button><button id="caseList">Listenansicht</button></div></div><div class="caseDeck"></div><div class="caseFoot"><span id="caseLegend"></span><button id="caseCoverage"></button></div>';
 const category=t=>shelfGroup(t.name)??legacyCategory(t);
 const legacyCategory=t=>t.name==='Tuna'?0:t.name==='Medicine case'?1:t.name==='Holodilnick'?0:['AI-2','CMS','Bandage','Grizzly','Analgin','SJ6','OScope','AFAK','Propital','Splint','Car medkit'].includes(t.name)?1:['Berkut','Mechanism','LK 3F','Takedown'].includes(t.name)?3:['MRE','Iskra','Crackers','Emelya','Saury','Squash','Herring','Croutons','Sugar','Mayo','Peas','Noodles','Tarker','Salt','Humpback','Sprats','Pâté','Water','Wasser'].includes(t.name)?0:({'Proviant':0,'Medizin':1,'Rucksäcke':3}[t.group]??2);
 const image=t=>typeof medicalIcons!=='undefined'&&medicalIcons.has(shelfName(t.name))?'<img alt="" draggable="false" src="'+medicalIcons.get(shelfName(t.name))+'">':art[t.name]?.src?.startsWith('data:image/')?'<img alt="" draggable="false" src="'+esc(art[t.name].src)+'">':'<span class="caseMissing">'+esc(t.name.slice(0,2).toUpperCase())+'</span>';
 const total=a=>a.reduce((n,t)=>n+t.qty,0), amount=a=>(a.every(t=>t.verified)?'':'≈ ')+total(a);
 const shape=i=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[i]+'"/></svg>';
 let room=null,inRoom=false,returnRoom=false;
 const deck=q('.caseDeck'),toggle=q('#roomToggle');
 function showRoom(on){
  inRoom=on;deck.hidden=on;q('.roomStage').hidden=!on;toggle.textContent=on?'Regalübersicht':'3D-Raum';
 }
 if(typeof createStockRoom==='function'&&window.THREE){
  deck.insertAdjacentHTML('beforebegin','<div class="roomStage" hidden><canvas tabindex="0" aria-label="3D-Lager. Ziehen zum Umsehen, Mausrad oder Pfeiltasten zum Gehen, Pos1 zum Eingang."></canvas><div class="roomGuide">Ziehen · Umsehen　 /　 Mausrad · Gehen　 /　 Regal anklicken</div><div class="roomShelves">'+labels.map((name,i)=>'<button data-shelf="'+i+'">'+name+' <b>–</b></button>').join('')+'</div><div class="walk">'+[['food','Dosen','Proviant aus der Nähe ansehen'],['med','Medizintaschen','Medizin aus der Nähe ansehen'],['boxes','Kisten','Kisten im Gang ansehen'],['tools','Material','Material aus der Nähe ansehen'],['bags','Taschen','Taschen aus der Nähe ansehen'],['left','↶','Links drehen'],['in','↑','Vorwärts'],['home','Eingang','Zum Eingang'],['out','↓','Zurück'],['right','↷','Rechts drehen']].map(([a,s,t])=>'<button data-walk="'+a+'" aria-label="'+t+'" title="'+t+'">'+s+'</button>').join('')+'</div></div>');
  const open=i=>{returnRoom=true;focus=i;showRoom(false);paint();q('[data-case]')?.focus({preventScroll:true})};
  try{
   room=createStockRoom(q('.roomStage'),open,openContainer);toggle.hidden=false;showRoom(true);
   toggle.onclick=()=>{focus=-1;returnRoom=false;showRoom(!inRoom);paint()};
   q('.roomShelves').onclick=e=>{const b=e.target.closest('[data-shelf]');if(b)open(+b.dataset.shelf)};
   q('canvas').addEventListener('webglcontextlost',()=>{if(root.isConnected&&room){returnRoom=false;showRoom(false);toggle.hidden=true;toast('3D pausiert · Regalübersicht aktiv')}},{once:true})
  }catch(err){console.warn('3D-Lager',err);q('.roomStage').remove();toggle.hidden=true}
 }
 function overview(){focus=-1;if(returnRoom){returnRoom=false;showRoom(true)}paint()}
 function match(t){return (!extraOnly||total(rows.filter(x=>x.name===t.name))>2)&&(!query||norm(t.name+' '+t.side+' '+labels[category(t)]+' '+(aliases[t.name]||'')).includes(query))}
 function highlight(){
  const matches=rows.filter(match),n=matches.length;
  room?.sync(labels.map((_,i)=>matches.filter(t=>category(t)===i).length),

   matches.reduce((q,t)=>{const k=shelfName(t.name);q[k]=(q[k]||0)+t.qty;return q},Object.create(null)));
  q('#caseCount').innerHTML='<b>'+new Set(rows.map(t=>t.name)).size+'</b> Arten <i></i> <b>'+amount(rows)+'</b> Stück'+(query||extraOnly?' <i></i> <b>'+n+'</b> Treffer':'');
  root.querySelectorAll('[data-piece]').forEach(b=>{const hit=match(rows[+b.dataset.piece]);b.classList.toggle('caseDim',!hit);b.classList.toggle('caseHit',!!(query||extraOnly)&&hit)});
 }
 function caseImage(key){
  const src=medicalIcons.get(key);
  return src?'<img alt="" src="'+esc(src)+'">':'<span class="caseMissing">'+esc(key.slice(0,2))+'</span>'
 }
 function catalog(){
  const cards=xplCases.map(([key,title,base,accent])=>{
   const count=rows.filter(t=>shelfName(t.name)===key);
   return '<button class="boxCard" style="--trim:'+accent+'" data-bin="'+esc(key)+'"><small>'+esc(title)+'</small>'+caseImage(key)+'<strong>'+esc(key)+'</strong><span>'+(count.length?amount(count)+' im Lager':'Vorschau')+'</span></button>'
  });
  dialog(title('Kisten & Taschen',btn('close','Schließen','data-dismiss'))+'<div class="boxLibrary">'+cards.join('')+'</div>');
  $('#dialog').querySelectorAll('[data-bin]').forEach(b=>b.onclick=()=>openContainer(b.dataset.bin,true))
 }
 function openContainer(name,back=false){
  const key=shelfName(name),{list,source,total}=binContents(key,rows,!!snapshot.profile,category);
  const mark=t=>'<div class="lotMark '+(t.name==='Lose'?'loose':'')+'" aria-hidden="true">'+Array.from({length:Math.min(t.qty,12)},(_,i)=>'<i style="--n:'+i+'"></i>').join('')+'</div>';
  const pieces=list.map(t=>'<div class="binItem"><div>'+(t.symbol?mark(t):image(t))+'</div><b>'+esc(t.name)+' × '+(t.verified?'':'≈ ')+t.qty+'</b><small>'+(t.symbol?'Symbolische Ansicht':esc(packing(t.name,t.qty)))+'</small></div>').join('');
  dialog(title(esc(key),btn('close','Schließen','data-dismiss'))+'<div class="binHeader">'+caseImage(key)+'<div><b>'+esc(source)+'</b><p>'+(list.length?amount(list)+' Einheiten':total?total+' im Lager':'')+'</p></div></div>'+(pieces?'<div class="binGrid binTray">'+pieces+'</div>':'')+(back?'<button id="allBoxes">← Alle Behälter</button>':''));
  if(back)$('#allBoxes').onclick=catalog
 }
 function paint(){
  const area=snapshot.stockSync?.manual?.areas?.Lager;
  q('.caseDeck').classList.toggle('caseZoom',focus!==-1);
  q('.caseDeck').innerHTML=labels.map((g,i)=>{
   if(focus!==-1&&focus!==i)return '';
   const a=rows.filter(t=>category(t)===i);
   let cols=focus===-1?[7,4,7,4][i]:Math.ceil(Math.sqrt(a.length*1.85));
   cols=Math.max(1,cols,Math.ceil(Math.sqrt(a.length*[2.9,1.65,2.25,1.3][i])-.2));
   const nr=Math.max(1,Math.ceil(a.length/cols));
   const box='<button class="caseLid" data-case="'+i+'" aria-expanded="'+(focus===i)+'"><span>'+shape(i)+g+'</span><small>'+a.length+' Arten　/　'+amount(a)+' Stück</small><b>'+(focus===i?(returnRoom?'Zum Raum　×':'Alle Kisten　×'):'↗')+'</b></button>';
   return '<section class="hardcase case'+i+'" style="--nx:'+cols+';--ny:'+nr+'"><div class="caseRim">'+box+'<div class="caseFoam">'+a.map((t,j)=>'<button class="casePiece" data-piece="'+rows.indexOf(t)+'" title="'+esc(t.name+' · '+t.side+(art[t.name]?.variant?' · Beispielbild':''))+'" style="--angle:'+[-5,3,-2,6,-4,2,0][j%7]+'deg"><span class="casePhoto">'+image(t)+'</span><span class="caseName">'+esc(t.name)+(focus!==-1?' · '+packing(t.name,t.qty):'')+'</span><strong class="'+(t.verified?'ok':'')+'">'+(t.verified?'✓':'≈')+t.qty+'</strong></button>').join('')+(a.length?'':'<span class="caseEmpty">Keine Sichtung</span>')+'</div></div><i class="latch"></i><i class="latch end"></i><span class="caseSerial">XPL　/　'+codes[i]+'</span></section>'
  }).join('')+(focus===-1?'<section class="caseScope" aria-label="Behälter"><h2>Spezialkisten <small>Modellansicht</small></h2>'+sections.map(key=>'<button class="proxyBay caseShortcut" data-bin="'+esc(key)+'">'+caseImage(key)+'<span>'+esc(key)+'</span></button>').join('')+'</section>':'');
  q('#caseLegend').textContent=(area?'Scan '+new Date(area.at*1000).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):'Sichtungen')+'　·　≈ geschätzt　 ✓ bestätigt　·　Nach Verwendung gruppiert';
  q('#caseCoverage').textContent=warnings||((area?.gaps||0)+' unsichere Übergänge　·　Erfassung prüfen ↗');
  if(snapshot.profile){
   q('#caseLegend').textContent=labSummary(snapshot.profile);
   q('#caseCoverage').textContent=area.frames+' Ansichten · '+area.gaps+' Lücken · Testdetails ↗';
  }
  highlight()
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='caseLibrary'){catalog();return}
  if(b.dataset.bin){openContainer(b.dataset.bin);return}
  if(b.dataset.case!=null){if(focus!==-1){overview();return}focus=+b.dataset.case;paint();q('[data-case="'+b.dataset.case+'"]')?.focus({preventScroll:true});return}
  if(b.id==='caseExtra'){extraOnly=!extraOnly;b.classList.toggle('on',extraOnly);b.setAttribute('aria-pressed',String(extraOnly));highlight();return}
  if(b.dataset.piece!=null){
   const t=rows[+b.dataset.piece],k=shelfName(t.name);
   if(xplCases.some(a=>a[0]===k)){openContainer(k);return}
  }
  if(snapshot.profile && (b.id==='caseCoverage'||b.dataset.piece!=null)){
   const t=rows[+b.dataset.piece];
   dialog(title(t?esc(t.name)+' × '+t.qty:'Lokaler Testlauf',btn('close','Schließen','data-dismiss'))+
    (t?'<div class="caseHero">'+image(t)+'</div>':'')+'<p>'+esc(labSummary(snapshot.profile))+'</p><p>Testbestand ohne Zugriff auf das Spiel. Ein simulierter Platz entspricht einem Stück. Mit „Test beenden“ kehrst du zum echten Lager zurück.</p>');
   return
  }
  if(b.id==='caseCoverage'){
   
   dialog(title('Was ist erfasst?',btn('close','Schließen','data-dismiss'))+'<p>'+esc([...new Set(rows.map(t=>t.side))].join(', ')||'Keine aktuelle Sichtung')+'</p><p>Die Kisten gruppieren die erkannten Artikel. Unsichere Übergänge können zu fehlenden oder ungenauen Mengen führen. Geschlossene Behälter, angelegte Ausrüstung und Gamma werden nicht automatisch mitgezählt.</p><p>Die Bilder zeigen teils Beispielvarianten. Buchstaben ersetzen fehlende Bilder. Spielgrafiken © Battlestate Games · tarkov.dev</p><button id="caseSync" class="primary">Zum Abgleich</button>');
   $('#caseSync').onclick=()=>{$('#dialog').close();go('sync')};return
  }
  if(b.dataset.piece==null)return;
  const t=rows[+b.dataset.piece],sum=total(rows.filter(x=>x.name===t.name));
  dialog('<div class="caseInfo">'+title(esc(t.name),btn('close','Schließen','data-dismiss'))+'<div class="caseHero">'+image(t)+'</div><p>'+esc(t.side)+'　·　'+amount([t])+' Stück　·　'+(t.verified?'bestätigt':'geschätzt')+'</p><p>'+(sum>2?(sum-2)+' über der Zweierreserve. Bedarf und Fundstatus vor einem Verkauf prüfen.':'Innerhalb deiner Zweierreserve.')+'</p>'+(art[t.name]?.variant?'<p>Beispielbild · Variante offen</p>':'')+'<div class="flex"><button id="caseEdit" class="primary">Menge prüfen</button><button id="caseNeed">Reserve &amp; FiR</button></div></div>');
  $('#caseEdit').onclick=()=>{$('#dialog').close();editQuantity(t)};
  $('#caseNeed').onclick=()=>{$('#dialog').close();$('#resOpen').click();if($('#resQ')){$('#resQ').value=t.name;$('#resQ').dispatchEvent(new Event('input'));all('#resList [data-res]').find(x=>x.dataset.res===t.name)?.click()}}
 };
 const key=e=>{if(e.key==='Escape'&&focus!==-1&&!$('#dialog').open)overview()};
 document.addEventListener('keydown',key);
 fetch('/stock-art.json').then(r=>r.json()).then(a=>{art=a;if(root.isConnected)paint()}).catch(()=>{});
 return {update(data,s,alt){if(snapshot.profile!==s.profile){focus=-1;extraOnly=false;q('#caseExtra').classList.remove('on');q('#caseExtra').setAttribute('aria-pressed','false');if(returnRoom)showRoom(true);returnRoom=false}rows=data.filter(t=>t.qty>0).sort((a,b)=>b.qty-a.qty||a.name.localeCompare(b.name,'de'));snapshot=s;aliases=alt||{};warnings='';paint()},search(v){query=norm(v);highlight()},warn(){warnings='Abgleich nicht erreichbar · Stand prüfen';q('#caseCoverage').textContent=warnings},destroy(){room?.destroy();room=null;document.removeEventListener('keydown',key)}}
}
