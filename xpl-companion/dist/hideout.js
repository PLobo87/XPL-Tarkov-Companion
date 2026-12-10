'use strict';
let hideCatalog=null;
async function loadHideoutCatalog(){
 try{
  const res=await fetch('/hideout.json',{cache:'no-store'});
  const d=await res.json();
  if(Array.isArray(d.stations)&&d.goods)hideCatalog=d;
 }catch{}
}
function hideoutOn(b,now=Date.now()){
 const age=now-Number(b.hideoutRequest);
 return !!b.hideoutRequest&&age>=0&&age<1800000;
}
function hideoutSummary(catalog,b,data,stock){
 const stations=[],materials=new Map(),money={},extra=[];
 for(const s of catalog.stations){
  const manual=b.hideoutLevels?.[s.key],read=data.hideoutLevels?.[s.key];
  const current=manual&&(read?.auto?manual.level!==null:(!read||manual.at>=Number(read.run||read.at)))?manual:read;
  const n=current?.level;
  const level=Number.isInteger(n)&&n>=0&&n<=s.levels.length?n:null;
  stations.push({...s,level,manual:!!manual&&current===manual});
  if(level===null||level===s.levels.length)continue;
  const next=s.levels[level];
  if(next.extra)extra.push(s.de);
  for(const [id,qty,fir] of next.needs){
   const g=catalog.goods[id];
   if(['RUB','USD','EUR'].includes(g.code)){money[g.code]=(money[g.code]||0)+qty;continue}
   if(!materials.has(id))materials.set(id,{...g,need:0,fir:0,stations:[]});
   const it=materials.get(id);
   it.need+=qty;if(fir)it.fir+=qty;
   it.stations.push(s.de+' '+(level+1)+' × '+qty);
  }
 }
 for(const it of materials.values()){
  const alias={HMatches:'Hunting matches',Cord:'Power cord',Meds:'Pile of meds',DFuel:'Dry fuel',Hose:'Corrugated hose',Tape:'Insulating tape'};
  const names=new Set([it.code,it.en,alias[it.code]].filter(Boolean).map(x=>x.toLowerCase()));
  const rows=stock.filter(r=>['Lager','Junkbox'].includes(r.side)&&names.has(r.name.toLowerCase()));
  it.seen=rows.reduce((n,r)=>n+r.qty,0);
  const verified=rows.filter(r=>r.verified).reduce((n,r)=>n+r.qty,0);
  const reserve=b.junkReserve?.[it.code],stamp=data.stockSync?.manual?.areas?.Lager?.at;
  const matched=reserve&&stamp&&reserve.qty===it.seen&&reserve.date===dt(stamp*1000,true)&&
    reserve.slots===rows.flatMap(r=>Array(r.qty).fill(r.side)).join(',')&&Number.isInteger(reserve.fir);
  const usableFir=matched?Math.min(it.seen,Math.max(0,reserve.fir)):0;
  it.left=Math.max(0,it.need-Math.max(verified,usableFir),it.fir-usableFir);
  it.pending=it.left>0&&(!rows.length||verified<it.seen||!!it.fir&&!matched);
 }
 return {stations,known:stations.filter(s=>s.level!=null).length,extra,money,
  items:[...materials.values()].sort((a,b)=>b.left-a.left||a.de.localeCompare(b.de,'de'))};
}
function hideResult(data){
 return hideoutSummary(hideCatalog,book,data,latestStock(data,book.syncStock));
}
function hideoutList(r){
 if(!r.known)return '<p class="hint">Noch keine Stufe erfasst. Öffne eine Station im Hideout oder trage ihre aktuelle Stufe unter Sync ein.</p>';
 const money=Object.entries(r.money).map(([k,v])=>v.toLocaleString('de-DE')+' '+k).join(' · ');
 return '<p class="hint">Nächste Stufen · '+r.known+' von '+r.stations.length+' Stationen bekannt. Nur geprüfter Vorrat wird abgezogen. FiR = im Raid gefunden. Questbedarf separat.</p>'+
  (money?'<p class="hoMoney">Baukosten · '+esc(money)+'</p>':'')+
  (r.extra.length?'<p class="hint">Zusätzliche Anforderungen im Spiel prüfen · '+esc(r.extra.join(', '))+'</p>':'')+
  (r.items.map(it=>'<div class="questLine"><div><b>'+esc(it.de)+'</b> · '+esc(it.code)+'<div class="hint">'+esc(it.stations.join(' · '))+'</div><div class="hint">Bedarf '+it.need+(it.fir?' · davon '+it.fir+' FiR':'')+' · im Lager gesehen '+it.seen+'</div></div><strong class="'+(it.left?'hoOpen':'')+'">'+(it.left?(it.pending?'Offen bis zu ':'Fehlen ')+it.left:'Vorrat reicht')+'</strong></div>').join('')||'<p class="hint">Keine weiteren gelisteten Materialien für diese Stufen.</p>');
}
function drawHideoutNeeds(data){
 const dest=$('#hideoutNeeds');if(!dest)return;
 const html=hideCatalog?hideoutList(hideResult(data)):'Offline-Katalog nicht verfügbar.';
 if(dest._html!==html){dest.innerHTML=html;dest._html=html}
}
function drawHideout(data,write,writing){
 const root=$('#hideoutPanel');if(!root)return;
 if(!hideCatalog){root.textContent='Hideout · Offline-Katalog fehlt.';return}
 if(!root.querySelector('#hoToggle')){
  root.innerHTML='<div class="missionTop"><div class="missionHeading"><span class="missionMark">'+ico('lager')+'</span><div><h2>Hideout-Ausbau</h2><p id="hoStatus" class="hint" role="status"></p></div></div><div class="tools"><button id="hoToggle" class="primary">Automatisch mitlesen</button><button data-go="supplies">Bedarf</button></div></div>'+
   '<details id="hoLevels"><summary>Ausbaustufen ansehen und ändern</summary><p class="hint">Aktuelle Stufe eintragen. 0 bedeutet ungebaut. Unbekannte Stationen bleiben aus der Rechnung. Die Erkennung liest nur eindeutige Stationsüberschriften. Ein manueller Wert hat Vorrang, bis du ihn auf Unbekannt zurücksetzt. Rezepte bleiben außen vor.</p><div id="hoGrid"></div></details>'+
   '<details><summary id="hoTotal"></summary><div id="hoRows"></div></details><div class="hint hoSource">PvP · Offline-Stand '+esc(hideCatalog.checked)+' · '+urlLink(hideCatalog.source,'tarkov.dev')+' · Materialbedarf ohne Händler- und Fertigkeitsstufen</div>';
  $('#hoToggle').onclick=()=>write({hideoutAuto:book.hideoutAuto===false,hideoutRequest:''});
  $('#hoGrid').onchange=async e=>{
   const select=e.target;if(!select.dataset.station)return;
   const name=select.dataset.station;
   const level=select.value===''?null:Number(select.value);
   const ok=await write({hideoutLevels:{...book.hideoutLevels,[name]:{at:Date.now(),level}}});
   if(!ok)$('#hoGrid')._html=null;
   select.blur();if(root.isConnected)drawHideout(window.questSnapshot||data,write,false);
  };
 }
 const on=book.hideoutAuto!==false,live=Date.now()/1000-data.updated<15;
 const r=hideResult(data),toggle=$('#hoToggle');
 toggle.textContent=on?'Automatik · Ein':'Automatik · Aus';
 toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(on));
 toggle.disabled=writing;
 const state=!on?'Aus':book.sightPaused?'Bilderkennung pausiert':!live?'Warte auf Bilderkennung':!data.passiveHideout?'Leser benötigt Neustart':data.inRaid?'Im Raid pausiert':data.state==='Aktiv · Hideout'?'Station erkannt':'Liest beim Öffnen einer Station mit';
 $('#hoStatus').textContent=state+' · '+r.known+' von '+r.stations.length+' Stufen bekannt';
 root.classList.toggle('isReading',on&&live&&data.state==='Aktiv · Hideout');
 const grid=$('#hoGrid');
 const html=r.stations.map(s=>'<label><b>'+esc(s.de)+'</b><small>'+esc(s.en)+(s.level==null?'':s.manual?' · manuell':' · gelesen')+'</small><select data-station="'+esc(s.key)+'" aria-label="'+esc(s.de)+'"><option value="">Unbekannt</option>'+Array.from({length:s.levels.length+1},(_,i)=>'<option value="'+i+'"'+(i===s.level?' selected':'')+'>'+(i?'Stufe '+i+(i===s.levels.length?' · fertig':''):'0 · ungebaut')+'</option>').join('')+'</select></label>').join('');
 if(grid._html!==html&&!grid.contains(document.activeElement)){grid.innerHTML=html;grid._html=html}
 $('#hoTotal').textContent='Nächste Ausbaustufen · '+r.items.filter(x=>x.left).length+' Materialarten offen';
 const list=$('#hoRows'),markup=hideoutList(r);
 if(list._html!==markup){list.innerHTML=markup;list._html=markup}
}
