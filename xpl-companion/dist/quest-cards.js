'use strict';
const questGlyphs={
 hand:['Abgabe oder Fund','M6 13V6a1.4 1.4 0 0 1 2.8 0v5-7.5a1.4 1.4 0 0 1 2.8 0V11 3a1.4 1.4 0 0 1 2.8 0v8-6a1.4 1.4 0 0 1 2.8 0v7l1.5-2a1.7 1.7 0 0 1 2.8 2l-4.1 7c-2.8 4.2-9 3.8-11.4.4l-4-6a1.6 1.6 0 0 1 2.5-2z'],
 visit:['Erkundung','M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
 mark:['Markierung','M5 22V3m0 1c5-5 9 4 15 0v10c-6 4-10-5-15 0'],
 place:['Ablegen','M3 13v8h18v-8M12 2v13m-5-5 5 5 5-5M4 17h16'],
 target:['Ziel','M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6M10 12h4'],
 exit:['Ausgang','M13 4H4v16h9M9 12h13m-5-5 5 5-5 5'],
 skill:['Fertigkeit','M3 21v-6h4v6zM10 21V9h4v12zM17 21V3h4v18z'],
 story:['Kapitel','M12 6C8 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-6-1-10 2v15'],
 daily:['Zeitaufgabe','M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 8v5l4 2M9 1h6'],
 task:['Aufgabe','M6 3h12v18H6zM9 8h6M9 12h6M9 16h3']
};
const wikiRoot='https://escapefromtarkov.fandom.com/wiki/';
const questKey=name=>name.normalize('NFKC').replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();
const questLookup=new Map(Object.entries(questIndex).map(([name,value])=>[questKey(name),value]));
const catalogRows=Object.entries(questIndex).map(([quest,meta])=>{
 const [,kind,modes,aliases,traders,maps,ids]=meta;
 for(const alias of aliases){
  const key=questKey(alias);
  if(!questLookup.has(key))questLookup.set(key,meta);
  else if(questLookup.get(key)?.[0]!==meta[0]&&!Object.hasOwn(questIndex,alias))questLookup.set(key,null);
 }
 const title=quest.replace(/ \[PV[EP] ZONE\]$/i,'');
 const key=questKey(title);
 if(!questLookup.has(key))questLookup.set(key,meta);
 const label=questGlyphs[kind][0];
 return {quest,kind,modes,ids,trader:traders.join(' / ')||label,map:[...maps,...modes].join(' · '),
  keywords:questKey([quest,...aliases,...traders,...maps,label,...modes].join(' '))};
}).sort((a,b)=>a.quest.localeCompare(b.quest,'de',{numeric:true}));
function filterCatalog(query,mode,kind){
 const terms=questKey(query).split(' ');
 return catalogRows.filter(r=>(!mode||r.modes.includes(mode))&&(!kind||kind===r.kind)&&terms.every(t=>r.keywords.includes(t)));
}
function questMeta(r){
 const name=String(r.quest||'').trim();
 const known=r.type==='Operational'?null:questLookup.get(questKey(name));
 const type=r.type==='Operational'?'daily':known?.[1]||'task';
 const [label,path]=questGlyphs[type]||questGlyphs.task;
 const href=wikiRoot+(known?known[0]:'Special:Search?query='+encodeURIComponent(name));
 const text=known?'Wiki':'Wiki-Suche';
 const icon='<span class="qGlyph" title="'+label+'"><svg viewBox="0 0 24 24" aria-label="'+label+'" role="img"><path d="'+path+'"/></svg></span>';
 const link='<a class="qWiki" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" aria-label="'+text+' · '+esc(name)+'">'+text+' ↗</a>';
 const id=known?.[6]?.[0];
 const art=/^[a-f0-9]{24}$/.test(id)?'<a class="qWiki qArt" href="https://assets.tarkov.dev/'+id+'.webp" target="_blank" rel="noopener noreferrer" aria-label="Questbild · '+esc(name)+'">Bild ↗</a>':'';
 return {icon,link,href,type,art};
}
function questCard(r,detail){
 const {icon,link,art}=questMeta(r);
 const pct=Number.isInteger(r.progress)&&r.progress>=0&&r.progress<=100?r.progress:null;
 const sub=[r.trader,r.map,r.type==='Story'?'Story':'',pct===null&&Number.isInteger(r.previousProgress)&&r.previousAt?'Zuletzt '+r.previousProgress+' % · '+dt(r.previousAt*1000):'',r.until?'bis '+dt(r.until*1000):''].filter(Boolean).join(' · ');
 return '<article class="qCard">'+icon+'<div class="qBody"><div class="qLine"><strong>'+esc(r.quest)+'</strong><span>'+(pct===null?'':pct+' %')+'</span></div><div class="qLine"><small>'+esc(sub)+'</small><span class="qLinks">'+(r.ids?art:'')+link+'</span></div>'+(detail?'<p>'+esc(detail)+'</p>':'')+(pct!==null?'<progress max="100" value="'+pct+'" aria-label="Fortschritt"></progress>':'')+'</div></article>';
}

function mountQuestLibrary(){
 const library=document.getElementById('qLibrary'),mine=document.getElementById('qMine'),all=document.getElementById('qAll');
 const kinds=Object.entries(questGlyphs).filter(([k])=>catalogRows.some(r=>r.kind===k));
 library.innerHTML='<div class="qFilters"><input type="search" aria-label="Katalog durchsuchen" placeholder="Titel, Händler oder Karte"><select aria-label="Datenquelle"><option value="">Alle Quellen</option><option>PvP</option><option>PvE</option><option>Story</option></select><select aria-label="Aufgabentyp"><option value="">Alle Typen</option>'+kinds.map(([key,[label]])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></div>'+
 '<p class="qInfo"><b aria-live="polite"></b> · Quellen von tarkov.dev und Wiki · Ohne persönliche Fortschritte oder zufällige Tagesaufgaben</p><div class="qResults"></div><button class="qMore">Weitere anzeigen</button>';
 const [search,mode,kind]=library.querySelectorAll('input,select'),more=library.querySelector('button'),results=library.querySelector('.qResults');
 let limit=40;
 function draw(){
  const rows=filterCatalog(search.value,mode.value,kind.value);
  library.querySelector('b').textContent=rows.length+' Treffer';
  results.innerHTML=rows.slice(0,limit).map(r=>questCard(r,'')).join('')||'<p>Keine passende Aufgabe. Ändere die Suche oder die Filter.</p>';
  more.hidden=limit>=rows.length;
 }
 for(const field of [search,mode,kind])field.oninput=()=>{limit=40;draw()};
 more.onclick=()=>{limit+=40;draw()};
 function toggle(open){
  document.getElementById('qPersonal').hidden=open;library.hidden=!open;
  mine.setAttribute('aria-pressed',String(!open));all.setAttribute('aria-pressed',String(open));
  if(open){draw();search.focus()}
 }
 mine.onclick=()=>toggle(false);all.onclick=()=>toggle(true);
}
