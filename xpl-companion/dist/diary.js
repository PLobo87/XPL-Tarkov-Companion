async function diaryPage(id){
 const token=uiSeq;
 let records=[];
 try{records=await api('diary')}catch{}
 if(token!==uiSeq)return;
 if(!records.length){show(head('Escape from Tarkov','Raid-Logbuch')+'<div class="card">Keine Einträge verfügbar. Falls der Companion noch in seiner ersten Version läuft, schließe ihn und öffne ihn nach fünf Minuten erneut.</div>');return}
 const r=records.find(x=>x.id===id)||records[0],s=r.session,m=maps.find(x=>x.name===s.map);
 const entries=[...r.timeline,...r.notes,...(book.routes?.[r.id]?.points||[])].sort((a,b)=>a.at.localeCompare(b.at));
 const route=book.routes?.[r.id]||{};
 const result=route.outcome||r.notes.find(n=>n.outcome)?.outcome||(s.status==='Gestartet'?'Offen':s.status);
 const pts=[...r.notes,...(route.points||[])].filter(x=>x.place).sort((a,b)=>a.at.localeCompare(b.at));
 const target=route.target??r.notes.find(n=>n.target)?.target??'';
 const dest=m?.markers.find(x=>x.name===target);
 const planned=route.plan||[];
 const stops=pts.map(e=>e.place);
 const times=pts.filter(e=>e.remaining!=null);
 const observed=times.length>=2?times[0].remaining-times.at(-1).remaining:null;
 show(head('Escape from Tarkov','Raid-Logbuch',`<select id="pickraid" aria-label="Runde auswählen">${records.map(t=>`<option value="${esc(t.id)}" ${t.id===r.id?'selected':''}>${esc(dt(t.session.date,true))} · ${esc(t.session.map)} · ${esc(t.session.role)}</option>`).join('')}</select><button id="dexport">JSON</button><button id="dimage" class="primary">Bild speichern</button>`)+
 `<div class="cols"><section class="card">${title(esc(s.map)+' · '+esc(s.role),'<small>'+esc(result)+'</small>')}<canvas width="1280" height="1100" id="trace" style="width:100%;display:block;border-radius:.65rem;background:#0b131b"></canvas>
 <p class="hint">${pts.length?'Orange · beobachtete Stationen, Lage ungefähr. Gestrichelt · Weg unbekannt. Türkis · geplant.':'Noch keine bestätigten Orte für diese Runde.'} ${m?urlLink('/maps/credits.html','Kartenquelle'):''}</p></section>
 <section class="card">${title('Raidverlauf',btn('refresh','Neu einlesen','id="dreload"'))}
 <div class="hint" style="margin-bottom:1rem">Suche ${dur(s.search)} · Spielstart nach ${dur(s.seconds)}${observed!=null?' · Beobachtet '+dur(observed):''}</div><div id="events">${entries.filter(e=>e.source!=='Spielprotokoll').map(e=>`<div class="todo"><small class="nowrap">${e.remaining!=null?'T−'+dur(e.remaining):esc(e.at.slice(11,19))}</small><div><b>${esc(e.label)}</b><div class="shy">${esc(e.source)}${e.place?' · '+(pts.indexOf(e)+1)+' / '+esc(e.place.name):''}${e.offset==null?' · nachgetragen':''}</div></div></div>`).join('')}</div>
 <details><summary>Ladeprotokoll · ${r.timeline.length} Zeitmarken</summary>${r.timeline.map(e=>'<p>'+esc(e.at.slice(11,19))+' · '+esc(e.label)+'</p>').join('')}</details><div id="routeTools"></div><form class="vstack spaced" id="dform"><label class="formlabel">Bestätigter Ort<select id="dplace" style="width:100%"><option value="">Ohne Ortsangabe</option>${(m?.markers||[]).map(p=>`<option>${esc(p.name)}</option>`).join('')}</select></label>
 <label class="formlabel">Ereignis<input id="devent" maxlength="280" placeholder="Was ist passiert?"></label><button class="primary">Im Logbuch speichern</button></form>
 <p class="hint">Zeitangaben stammen aus dem Spielprotokoll oder vom Eintragen einer Notiz. Bei nachgetragenen Orten entspricht die Reihenfolge nicht unbedingt dem tatsächlichen Laufweg.</p></section></div>`);
 async function saveRoute(patch){
  book.routes??={};book.routes[r.id]={...route,...patch};await persist();if(uiSeq===token)go('diary',r.id)
 }
 if(typeof routeEditor==='function')routeEditor({records,r,s,m,route,result,target,planned,saveRoute});
 $('#pickraid').onchange=e=>go('diary',e.target.value);
 $('#dreload').onclick=()=>go('diary',r.id);
 $('#dform').onsubmit=async e=>{
   e.preventDefault();const place=$('#dplace').value,label=$('#devent').value.trim();if(!place&&!label)return toast('Wähle einen Ort oder ergänze eine Notiz.');
   const b=$('button',e.target);b.disabled=true;
   try{await api('note',{id:r.id,place,label});if(uiSeq===token)go('diary',r.id)}catch{b.disabled=false;toast('Eintrag konnte nicht gespeichert werden.')}
 };
 function download(blob,suffix){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Raid-'+r.id+suffix;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
 $('#dexport').onclick=()=>download(new Blob([JSON.stringify({...r,route,result,target},null,2)],{type:'application/json'}),'.json');
 const canvas=$('#trace'),ctx=canvas.getContext('2d');
 const imgBtn=$('#dimage');imgBtn.disabled=true;
 function draw(img){
  ctx.fillStyle='#0b131b';ctx.fillRect(0,0,1280,1100);
  const text=(v,x,y,size,color='#f4f8fb',width=1180)=>{ctx.font='600 '+size+'px Inter, sans-serif';ctx.fillStyle=color;ctx.fillText(v,x,y,width)};
  text('xPL   /   RAID-LOGBUCH',44,56,25,'#74e4d2');
  text(s.map+'  ·  '+s.role,44,122,52);text(dt(s.date,true),830,61,28,'#b3c5d4',400);text(result,830,112,27,'#ffcd93',415);
  if(img){
   const z=Math.min(1190/m.width,770/m.height),w=m.width*z,h=m.height*z,x=(1280-w)/2,y=154+(770-h)/2;
   ctx.drawImage(img,x,y,w,h);
   ctx.fillStyle='rgba(3,14,22,.29)';ctx.fillRect(x,y,w,h);
   const line=(arr,color)=>{if(arr.length<2)return;ctx.save();ctx.beginPath();arr.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](x+p.x*w,y+p.y*h));ctx.lineWidth=8;ctx.strokeStyle='#081b23';ctx.stroke();ctx.lineWidth=5;ctx.strokeStyle=color;ctx.setLineDash([10,9]);ctx.stroke();ctx.restore()};
   const plan=planned.map(n=>m.markers.find(p=>p.name===n)).filter(Boolean).map(p=>({x:p.x/m.width,y:p.y/m.height}));
   if(dest)plan.push({x:dest.x/m.width,y:dest.y/m.height});
   line(plan,'#70e6ce');line(stops,'#ffcc82');
   plan.forEach((p,i)=>{const xx=x+p.x*w,yy=y+p.y*h;ctx.strokeStyle='#76f4dc';ctx.lineWidth=5;ctx.strokeRect(xx-13,yy-13,26,26);if(i===plan.length-1&&dest){ctx.lineWidth=6;ctx.strokeStyle='#00141c';ctx.font='600 23px Inter, sans-serif';ctx.strokeText('Ziel · '+target,xx+24,yy+5,320);text('Ziel · '+target,xx+24,yy+5,23,'#76f4dc',320)}});
   const occupied=[];
   pts.forEach((e,i)=>{
     const px=x+e.place.x*w,py=y+e.place.y*h;
     ctx.beginPath();ctx.arc(px,py,19,0,Math.PI*2);ctx.fillStyle='#ffcc82';ctx.fill();ctx.strokeStyle='#0b131b';ctx.lineWidth=4;ctx.stroke();
     ctx.textAlign='center';text(String(i+1),px,py+8,22,'#0b131b',32);ctx.textAlign='left';
     const left=px>860,xx=px+(left?-27:27);let yy=py+7;
     while(occupied.some(p=>Math.abs(p[0]-xx)<265&&Math.abs(p[1]-yy)<27))yy+=29;
     occupied.push([xx,yy]);ctx.textAlign=left?'right':'left';ctx.lineWidth=6;ctx.strokeStyle='#0b131b';ctx.font='600 22px Inter, sans-serif';ctx.strokeText(e.place.name,xx,yy,260);text(e.place.name,xx,yy,22,'#fff',260);ctx.textAlign='left'
   });
   text('Karte · '+m.author+' · CC BY-NC-SA 4.0 · eigene Markierungen',44,1068,20,'#afc1d2');
  }else text('Für diese Karte liegt keine Zeichnung vor.',44,500,34);
  text('Suche  '+dur(s.search)+'     Karte  '+dur(s.location)+'     Spielstart  '+dur(s.seconds)+'     Orte  '+pts.length,44,982,32,'#a6eade');
  text(pts.length?'Beobachtete Stationen · gestrichelt = Verlauf geschätzt':'Noch keine Ortsangaben',44,1027,22,'#b0c5d2');
  imgBtn.disabled=false;imgBtn.onclick=()=>canvas.toBlob(b=>{if(b)download(b,'.png')},'image/png')
 }
 routeView({m,r,s,pts,planned,target,result,route,saveRoute});raidOverview(records,r);if(m){const img=new Image();img.onload=()=>draw(img);img.onerror=()=>draw(null);img.src=m.src}else draw(null)
}
function routeEditor({records,r,s,m,route,result,target,planned,saveRoute}){
 const options=(arr,v)=>arr.map(n=>'<option '+(n===v?'selected':'')+' value="'+esc(n)+'">'+esc(n||'Offen')+'</option>').join('');
 const same=records.filter(t=>t.session.map===s.map&&t.session.role===s.role);
 const previous=same.find(t=>t.id!==r.id&&t.session.date<s.date&&book.routes?.[t.id]?.plan?.length);
 const names=(m?.markers||[]).map(p=>p.name);
 const exits=(m?.markers||[]).filter(p=>p.type==='exit'&&(!p.side||p.side==='Beide'||p.side===s.role)).map(p=>p.name);
 const outcomes=same.map(t=>book.routes?.[t.id]?.outcome||t.notes.find(n=>n.outcome)?.outcome).filter(o=>o&&o!=='Offen');
 $('#routeTools').innerHTML='<details><summary>Plan & Ergebnis bearbeiten</summary><div class="vstack spaced"><label>Mission<input id="mission" maxlength="160" placeholder="Ziel der Runde"></label><label>Ausgang<select id="exitGoal">'+options([...new Set(['',...exits,target])],target)+'</select></label><label>Ergebnis<select id="outcome">'+options([...new Set(['Offen','Überlebt','Zeit abgelaufen','Gestorben','Abbruch',result])],result)+'</select></label><div id="planList"></div><select aria-label="Planstation" id="planStop">'+options(names,'')+'</select><div class="tools"><button id="planAdd">+ Station</button><button id="planBack">Zurück</button></div>'+(previous?'<button id="planCopy">Vorigen Plan übernehmen</button>':'')+'<button class="primary" id="planSave">Speichern</button></div></details><details><summary>Ort oder Notiz ergänzen</summary><div id="notebox"></div><label><input type="checkbox" id="routeClick"> Ort auf Karte setzen</label>'+(route.points?.length?'<button id="undoMap">Letzten Kartenpunkt entfernen</button>':'')+'</details><p class="hint">'+same.length+' Runden · '+esc(s.map)+' / '+esc(s.role)+' · '+outcomes.length+' erfasst, davon '+outcomes.filter(o=>o==='Überlebt').length+' überlebt</p>';
 $('#notebox').append($('#dform'));$('#mission').value=route.mission||'';
 let plan=planned.slice();
 const render=()=>$('#planList').textContent=plan.join(' → ')||'Noch keine geplanten Stationen';
 render();$('#planAdd').onclick=()=>{if($('#planStop').value)plan.push($('#planStop').value);render()};
 $('#planBack').onclick=()=>{plan.pop();render()};
 if(previous)$('#planCopy').onclick=()=>{let p=book.routes[previous.id];plan=p.plan.slice();$('#mission').value=p.mission||'';$('#exitGoal').value=p.target||'';render()};
 $('#planSave').onclick=()=>saveRoute({mission:$('#mission').value.trim(),plan,target:$('#exitGoal').value,outcome:$('#outcome').value});
 if($('#undoMap'))$('#undoMap').onclick=()=>saveRoute({points:route.points.slice(0,-1)});
}
function routeView({m,r,s,pts,planned,target,result,route,saveRoute}){
 if(!m)return;
 const box=document.createElement('aside');box.className='side trip';
 const panel=$('#events').closest('section'),canvas=$('#trace');
 box.innerHTML='<div class="eyebrow">Raid-Logbuch · '+esc(s.role)+'</div><div class="row"><h1>'+esc(s.map)+'</h1><small style="color:var(--orange)">'+esc(result)+'</small></div><div id="pickrow"></div><div class="hint">'+esc([route.mission,...planned,target].filter(Boolean).join(' → '))+'</div><div id="triplog"></div><div id="downloads" class="tools"></div>';
 $('#pickrow',box).append($('#pickraid'),$('#dreload'));$('#downloads',box).append($('#dimage'),$('#dexport'),canvas);canvas.hidden=true;canvas.style.display='none';
 panel.querySelector('.sectionHead').remove();panel.querySelector('p.hint')?.remove();$('#triplog',box).append(...panel.children);
 $screen.className='mapLayout';$screen.innerHTML='<div id="field"><img id="terrain" draggable="false" alt="'+esc(m.name)+'"><div id="tripLayer"></div><div class="float tripkey"><b>● Stationen</b><span>┄ geschätzt</span><strong>□ Plan</strong></div><div class="float zoom">'+btn('plus','Vergrößern','id="zin"')+btn('minus','Verkleinern','id="zout"')+btn('fit','Ganze Karte','id="fit"')+btn('map','Normale Karte','data-go="'+m.id+'"')+'</div><div class="mapFooter">'+urlLink('/maps/credits.html',m.author+' · CC BY-NC-SA 4.0')+'</div></div>';
 $screen.append(box);
 const field=$('#field'),img=$('#terrain'),layer=$('#tripLayer');img.src=m.src;
 const plan=[...planned,target].map(n=>m.markers.find(p=>p.name===n)).filter(Boolean).map(p=>({...p,x:p.x/m.width,y:p.y/m.height}));
 const actual=pts.map(e=>e.place);
 const path=(a,c)=>a.length<2?'':'<polyline points="'+a.map(p=>[p.x*1000,p.y*1000].join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="5" stroke-dasharray="10 7" vector-effect="non-scaling-stroke"/>';
 layer.innerHTML='<svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" style="filter:drop-shadow(0 1px 3px #000)">'+path(plan,'#6cedcf')+path(actual,'#ffb457')+'</svg>';
 let zoom=1,u=.5,v=.5,x,y,w,h,drag;
 const pins=[];
 function pin(p,label,i){
  const b=document.createElement('button');b.className='tripPin'+(i<0?' goal':'');b.innerHTML='<b>'+label+'</b><span>'+esc(p.name)+'</span>';b.title=p.name;b.onclick=()=>focus(p,i);layer.append(b);pins.push({b,p,i})
 }
 plan.forEach((p,i)=>pin(p,i===plan.length-1&&p.name===target?'◇':String.fromCharCode(65+i),-1));actual.forEach((p,i)=>pin(p,i+1,i));
 function paint(){
  const W=field.clientWidth,H=field.clientHeight,k=Math.min((W-60)/m.width,(H-140)/m.height)*zoom;
  w=m.width*k;h=m.height*k;x=W/2-u*w;y=H/2-v*h;
  for(const t of [layer,img])Object.assign(t.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px'});
  const taken=pins.map(({p})=>[p.x*w-18,p.y*h-18,p.x*w+18,p.y*h+18]);
  for(const {b,p} of pins){
   const X=p.x*w,Y=p.y*h;b.style.left=X+'px';b.style.top=Y+'px';const l=$('span',b);l.hidden=false;let ok=false;
   const a=l.offsetWidth,d=l.offsetHeight;
   for(const [dx,dy] of [[24,-d/2],[-a-24,-d/2],[24,12],[-a-24,12],[24,-d-12],[-a-24,-d-12]]){
    const L=X+dx,T=Y+dy;if(L+x<0||L+x+a>W||T+y<0||T+y+d>H||taken.some(([i,j,k,q])=>L<k&&L+a>i&&T<q&&T+d>j))continue;
    taken.push([L-2,T-2,L+a+2,T+d+2]);l.style.left=dx+'px';l.style.top=dy+'px';ok=true;break
   }l.hidden=!ok;
  }
 }
 function focus(p,i){u=p.x;v=p.y;zoom=Math.max(zoom,2.1);paint();all('.tripRow').forEach(b=>b.classList.toggle('chosen',+b.dataset.num===i));$('.tripRow.chosen')?.scrollIntoView({block:'nearest'})}
 const rows=all('#events .todo');const notes=[...r.timeline,...r.notes,...(route.points||[])].filter(e=>e.source!=='Spielprotokoll').sort((a,b)=>a.at.localeCompare(b.at));
 rows.forEach((row,j)=>{const e=notes[j],i=pts.indexOf(e);if(i<0)return;const b=document.createElement('button');b.className='tripRow';b.dataset.num=i;b.innerHTML='<b>'+(i+1)+'</b><span>'+esc(e.place.name)+'</span><small>'+esc($('small',row).textContent)+'</small>';b.title=e.label;b.onclick=()=>focus(e.place,i);row.replaceWith(b)});
 $('#fit').onclick=()=>{zoom=1;u=v=.5;paint()};const scale=f=>{zoom=Math.max(.7,Math.min(8,zoom*f));paint()};
 $('#zin').onclick=()=>scale(1.3);$('#zout').onclick=()=>scale(1/1.3);
 field.onwheel=e=>{e.preventDefault();const rect=field.getBoundingClientRect(),px=(e.clientX-rect.left-x)/w,py=(e.clientY-rect.top-y)/h,old=zoom;scale(Math.exp(-Math.sign(e.deltaY)*.17));u+=(px-u)*(1-old/zoom);v+=(py-v)*(1-old/zoom);paint()};
 field.onpointerdown=e=>{if(e.button||e.target.closest('button,a,.float'))return;drag=[e.clientX,e.clientY,u,v];field.setPointerCapture(e.pointerId)};
 field.onpointermove=e=>{if(!drag)return;u=drag[2]-(e.clientX-drag[0])/w;v=drag[3]-(e.clientY-drag[1])/h;paint()};
 field.onpointercancel=()=>drag=null;
 field.onpointerup=e=>{if(!drag)return;const d=drag;drag=null;if(!$('#routeClick').checked||Math.hypot(e.clientX-d[0],e.clientY-d[1])>4)return;
 const rect=layer.getBoundingClientRect(),px=(e.clientX-rect.left)/w,py=(e.clientY-rect.top)/h;if(px<0||py<0||px>1||py>1)return;
 const name=$('#devent').value.trim()||'Station '+(pts.length+1);
 saveRoute({points:[...(route.points||[]),{place:{name,x:px,y:py,approx:true},label:name,at:new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,19),source:'Auf Karte nachgetragen'}]})};
 resize=paint;paint()
}

function raidOverview(records,r){
 const open=document.createElement('button');open.id='raidIndex';open.textContent='Alle Runden · '+records.length;
 $('#pickraid').parentElement.before(open);
 open.onclick=()=>{
  const d=$('#dialog');
  dialog(title('Alle Runden',btn('close','Schließen','data-dismiss'))+'<div class="tools"><select id="filterMap" aria-label="Karte"><option value="">Alle Karten</option>'+[...new Set(records.map(t=>t.session.map))].map(n=>'<option>'+esc(n)+'</option>').join('')+'</select><select id="filterRole" aria-label="Rolle"><option value="">Alle Rollen</option><option>PMC</option><option>Scav</option></select><label><input type="checkbox" id="withRoute"> Mit Stationen</label><span id="matches" class="hint"></span></div><div id="raidRows"></div>');
  function draw(){
   const rows=records.map(t=>{
    const s=t.session,p=book.routes?.[t.id]||{},places=[...t.notes,...(p.points||[])].filter(n=>n.place).length;
    if(($('#filterMap').value&&$('#filterMap').value!==s.map)||($('#filterRole').value&&$('#filterRole').value!==s.role)||($('#withRoute').checked&&!places))return '';
    const state=p.outcome||t.notes.find(n=>n.outcome)?.outcome||(s.status==='Gestartet'?'Offen':s.status);
    return '<button data-raid="'+esc(t.id)+'" class="raidLink '+(r.id===t.id?'current':'')+'"><span>'+esc(dt(s.date,true))+'</span><b>'+esc(s.map)+' · '+esc(s.role)+'</b><span>'+dur(s.seconds)+'</span><span>'+places+'</span><span>'+esc(state)+'</span></button>'
   }).filter(Boolean);
   $('#matches').textContent=rows.length+' von '+records.length;
   $('#raidRows').innerHTML='<div class="raidLink hint"><span>Beginn</span><span>Karte · Rolle</span><span>Ladezeit</span><span>Orte</span><span>Ergebnis</span></div>'+rows.join('');
   all('[data-raid]',d).forEach(b=>b.onclick=()=>{d.close();go('diary',b.dataset.raid)})
  }
  for(const el of all('select,input',d))el.onchange=draw;draw()
 };
}

