// Two boot soles. Use the same silhouette on the interactive map and its PNG.
const tripSoles='M3.3 14.8C2.3 12.5 1.2 9.6 2 7.5C3 4.7 6.7 4.4 8.3 7.2C9.6 9.4 9.6 12 9.2 13.8ZM4 16.3L9.4 15.4L10 18.1Q10.6 21.3 7.6 21.8Q4.8 22.4 4.4 19.2ZM14.6 9.7C14 7 14.3 3.9 16.3 2C18.6-.1 22.1 1.5 22.2 4.8Q22.2 8.3 20.5 11ZM14.4 11.4L20 12.6L19.2 15.6Q18.6 18.3 15.8 17.8Q13 17.2 13.7 14.6Z';
const tripIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="'+tripSoles+'"/></svg>';
function tripTime(e){
 if(e.remaining!=null)return 'T−'+dur(e.remaining);
 if(e.reconstructed)return 'Nacherzählt';
 if(e.offset==null)return 'Nachtrag';
 return e.at.slice(11,19);
}
function tripImageKey(r,e){
 if(e.originalKey)return e.originalKey;
 return JSON.stringify([r.id,e.at,e.routeOrder??null,e.place.name,e.place.x,e.place.y]);
}
function tripPoint(r,route,n){
 if(!n.place)return n;
 const originalKey=tripImageKey(r,n),edit=route.edits?.[originalKey];
 return {...n,originalKey,originalPlace:n.place,place:{...n.place,...edit},label:edit?.note??n.label};
}
// The curve is anchored to the map. Only the shoe spacing uses display pixels.
// Stable variations keep the same bends across redraws, zoom and export.
function trailSegment(points,i,w,h){
 const p=points[i-1],q=points[i],prev=points[i-2]||p,next=points[i+1]||q;
 const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);
 const tangent=(a,b)=>{
  const k=Math.min(.21,len*.33/(Math.hypot(b.x-a.x,b.y-a.y)||1));
  return {x:(b.x-a.x)*k,y:(b.y-a.y)*k};
 };
 const s=tangent(prev,q),t=tangent(p,next);
 const span=Math.min(w,h),sign=[1,1,-1,-1,1,1,-1][i%7];
 const amplitude=sign*Math.min(len*.108,span*.033),phase=i*2.39;
 const count=1.1+Math.min(3,len/span*2.8);
 const at=u=>{
  if(u<=0||!len)return p;
  if(u>=1)return q;
  const v=1-u,weight=16*u*u*v*v;
  const coord=k=>p[k]*v*v*v+3*(p[k]+s[k])*v*v*u+3*(q[k]-t[k])*v*u*u+q[k]*u*u*u;
  const wave=u*count*2*Math.PI;
  const drift=amplitude*weight*(.57+.56*Math.sin(wave+phase)+.17*Math.sin(wave*1.83-phase));
  return {x:Math.max(0,Math.min(w,coord('x')-dy/len*drift)),y:Math.max(0,Math.min(h,coord('y')+dx/len*drift))};
 };
 return {at,len};
}
function walkTrail(points,w,h,step,emit){
 if(w<=0||h<=0||step<=0)return;
 let side=1;
 const a=points.map(p=>({x:p.x*w,y:p.y*h}));
 for(let i=1;i<a.length;i++){
  const p=a[i-1],q=a[i],{at,len}=trailSegment(a,i,w,h);
  if(len<step*2.7)continue;
  let x=p.x,y=p.y,dist=0,threshold=step*1.45,n=0,paused=false,turn=false;
  const count=Math.ceil(len/2.5),pauseAt=.45+.19*Math.sin(i*3.71);
  for(let j=1;j<=count;j++){
   const u=j/count,{x:X,y:Y}=at(u),angle=Math.atan2(Y-y,X-x);
   dist+=Math.hypot(X-x,Y-y);x=X;y=Y;
   if(dist<threshold||Math.hypot(q.x-x,q.y-y)<step*1.25)continue;
   const pause=!paused&&len>step*10&&u>=pauseAt;
   const beat=i*13.9+n*1.37,offset=side*step*((pause||turn ? .275 : .185)+.035*Math.sin(beat*2.1));
   const glance=(i%2?1:-1)*(pause ? .42 : turn ? .59 : 0);
   emit(x-Math.sin(angle)*offset,y+Math.cos(angle)*offset,
        angle+Math.PI/2+glance+side*.12+.092*Math.cos(beat),side);
   const stride=pause ? .48 : turn ? .9 : 1+.16*Math.sin(beat)+.085*Math.cos(beat*2.7);
   threshold+=step*stride;side=-side;n++;turn=pause;paused=paused||pause;
  }
 }
}
function drawTrail(ctx,stops,w,h,step,footprints){
 const shoe=new Path2D('M-3.1 1C-3.6-1.6-4-7 0-7C4-7 3.8-2 2.6 1ZM-2.6 2.5L2.3 2.5L2.3 5.3Q2 7.6 0 7.6Q-2.4 7.6-2.6 5.3Z');
 ctx.save();ctx.fillStyle='#ffbf75';ctx.strokeStyle='#09141a';ctx.lineWidth=2;ctx.lineJoin='round';
 walkTrail(stops,w,h,step,(x,y,angle,side)=>{
  if(footprints)footprints.push([x,y]);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(side*step/21,step/21);ctx.stroke(shoe);ctx.fill(shoe);ctx.restore()
 });
 ctx.restore();
}
// Screenshots are selected explicitly. Keep them out of the notebook, API and exports.
function tripImage(key,file){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('xpl-diary-images'+(db.mode==='pvp'?'':'-'+db.mode),1);
  req.onupgradeneeded=()=>req.result.createObjectStore('photos');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction('photos',file===undefined?'readonly':'readwrite');
    const store=tx.objectStore('photos');
    const action=file===undefined?store.get(key):file===null?store.delete(key):store.put(file,key);
    tx.oncomplete=()=>resolve(action.result);
    tx.onabort=()=>reject(tx.error);
   }catch(err){reject(err)}finally{db.close()}
  };
 });
}
function tripEvidence(field,r,pts,editPoint){
 const card=document.createElement('section');
 card.className='tripEvidence';card.hidden=true;card.id='tripEvidence';
 field.append(card);
 let locked=-1,shown=-1,generation=0;
 function hide(){
  ++generation;shown=-1;card.hidden=true;card.replaceChildren();
 }
 function highlight(i){
  all('[data-stop]',field.parentElement).forEach(b=>b.classList.toggle('viewing',Number(b.dataset.stop)===i));
 }
 async function reveal(i){
  if(i<0){hide();highlight(-1);return}
  const e=pts[i],key=tripImageKey(r,e),seq=++generation;
  shown=i;highlight(i);card.hidden=false;card.classList.toggle('locked',i===locked);
  const time=e.reconstructed&&e.remaining==null?'Besuchszeit unbekannt':e.remaining!=null?'Restzeit '+dur(e.remaining):'Notiert um '+e.at.slice(11,19);
  const source=e.place.approx?'Lage ungefähr':e.reconstructed?'Im Gespräch bestätigt':e.source;
  card.innerHTML='<div class="row"><small>STATION '+String(i+1).padStart(2,'0')+' · '+esc(source)+'</small>'+
   (locked===i?btn('close','Details schließen','data-hide-stop'):'')+'</div><h2>'+esc(e.place.name)+'</h2><div class="tripTime">'+esc(time)+'</div><p>'+esc(e.label)+'</p>'+
   '<img hidden alt="Screenshot zur Station"><div class="tripPhotoState">Lokales Bild wird geprüft …</div>'+
   (locked===i?'<div class="tripPhotoActions"><button data-edit-stop>Bearbeiten</button><label>Screenshot zuordnen<input type="file" accept="image/png,image/jpeg,image/webp"></label><button hidden data-unlink>Bild lösen</button></div>':'');
  const live=()=>seq===generation&&field.isConnected;
  const pic=$('img',card),state=$('.tripPhotoState',card),remove=$('[data-unlink]',card);
  if(locked===i){
   $('[data-hide-stop]',card).onclick=()=>select(-1);
   $('[data-edit-stop]',card).onclick=()=>editPoint(i);
   $('input',card).onchange=async ev=>{
    const file=ev.target.files[0];if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))return toast('Bitte ein PNG, JPEG oder WebP wählen.');
    try{
     const decoded=await createImageBitmap(file);decoded.close();
     await tripImage(key,file);if(live())reveal(i);
    }catch{toast('Das Bild konnte nicht lokal gespeichert werden.')}
   };
   remove.onclick=async()=>{try{await tripImage(key,null);if(live())reveal(i)}catch{toast('Das Bild konnte nicht gelöst werden.')}};
  }
  try{
   const file=await tripImage(key);if(!live())return;
   if(!file){state.textContent=locked===i?'Kein Screenshot · Bilder bleiben in diesem Browserprofil.':'Kein Screenshot · Klick für Details';return}
   if(remove)remove.hidden=false;
   const reader=new FileReader();
   reader.onload=()=>{if(live()){pic.src=reader.result;pic.hidden=false;state.textContent='Lokal zugeordnetes Bild'}};
   reader.onerror=()=>{if(live())state.textContent='Bild nicht lesbar'};
   reader.readAsDataURL(file);
  }catch{if(live())state.textContent='Lokaler Bildspeicher nicht verfügbar'}
 }
 function select(i){locked=i;reveal(i);if(i<0)all('.tripRow.chosen').forEach(b=>b.classList.remove('chosen'))}
 function bind(b,i){
  b.dataset.stop=i;b.setAttribute('aria-controls',card.id);
  const preview=()=>{if(locked<0&&shown!==i&&!field.classList.contains('movingStop'))reveal(i)};
  const leave=()=>{if(locked<0&&shown===i)reveal(-1)};
  b.onpointerenter=preview;b.onpointerleave=leave;b.onfocus=preview;b.onblur=leave;
 }
 const escape=e=>{if(e.key==='Escape'&&!$('#dialog').open)select(-1)};
 document.addEventListener('keydown',escape);
 teardown=()=>{document.removeEventListener('keydown',escape);hide()};
 return {bind,select};
}
async function diaryPage(id){
 const token=uiSeq;
 let records=[];
 try{records=await api('diary')}catch{}
 if(token!==uiSeq)return;
 if(!records.length){show(head('Escape from Tarkov','Raid-Logbuch')+'<div class="card">Keine Einträge verfügbar. Falls der Companion noch in seiner ersten Version läuft, schließe ihn und öffne ihn nach fünf Minuten erneut.</div>');return}
 const r=records.find(x=>x.id===id)||records[0],s=r.session,m=maps.find(x=>x.name===s.map);
 const route=book.routes?.[r.id]||{};
 const entries=[...r.timeline,...r.notes,...(route.points||[])].map(n=>tripPoint(r,route,n)).sort((a,b)=>a.at.localeCompare(b.at));
 const result=route.outcome||r.notes.find(n=>n.outcome)?.outcome||(s.status==='Gestartet'?'Offen':s.status);
 const pts=entries.filter(n=>n.place);
 const target=route.target??r.notes.find(n=>n.target)?.target??'';
 const dest=m?.markers.find(x=>x.name===target);
 const planned=route.plan||[];
 const stops=pts.map(e=>e.place);
 const times=pts.filter(e=>e.remaining!=null);
 const observed=times.length>=2?times[0].remaining-times.at(-1).remaining:null;
 show(head('Escape from Tarkov','Raid-Logbuch',`<select id="pickraid" aria-label="Runde auswählen">${records.map(t=>`<option value="${esc(t.id)}" ${t.id===r.id?'selected':''}>${esc(dt(t.session.date,true))} · ${esc(t.session.map)} · ${esc(t.session.role)}</option>`).join('')}</select><button id="dexport">JSON</button><button id="dimage" class="primary">Bild speichern</button>`)+
 `<div class="cols"><section class="card">${title(esc(s.map)+' · '+esc(s.role),'<small>'+esc(result)+'</small>')}<canvas width="1280" height="1100" id="trace" style="width:100%;display:block;border-radius:.65rem;background:#0b131b"></canvas>
 <p class="hint">${pts.length?'Kleine Schritte verbinden die Stationen. Türkis steht für geplante Orte.':'Noch keine bestätigten Orte für diese Runde.'} ${m?urlLink('/maps/credits.html','Kartenquelle'):''}</p></section>
 <section class="card">${title('Raidverlauf',btn('refresh','Neu einlesen','id="dreload"'))}
 <div class="hint" style="margin-bottom:1rem">Suche ${dur(s.search)} · Spielstart nach ${dur(s.seconds)}${observed!=null?' · Beobachtet '+dur(observed):''}</div><div id="events">${entries.filter(e=>e.source!=='Spielprotokoll').map(e=>`<div class="todo"><small class="nowrap">${esc(tripTime(e))}</small><div><b>${esc(e.label)}</b><div class="shy">${esc(e.source)}${e.place?' · '+(pts.indexOf(e)+1)+' / '+esc(e.place.name):''}${e.offset==null?' · nachgetragen':''}</div></div></div>`).join('')}</div>
 <details><summary>Ladeprotokoll · ${r.timeline.length} Zeitmarken</summary>${r.timeline.map(e=>'<p>'+esc(e.at.slice(11,19))+' · '+esc(e.label)+'</p>').join('')}</details><div id="routeTools"></div><form class="vstack spaced" id="dform"><label class="formlabel">Bestätigter Ort<select id="dplace" style="width:100%"><option value="">Ohne Ortsangabe</option>${(m?.markers||[]).map(p=>`<option>${esc(p.name)}</option>`).join('')}</select></label>
 <label class="formlabel">Ereignis<input id="devent" maxlength="280" placeholder="Was ist passiert?"></label><button class="primary">Im Logbuch speichern</button></form>
 <p class="hint">Besuchszeiten bleiben bei Nacherzählungen offen. Die Reihenfolge folgt den Angaben im Logbuch.</p></section></div>`);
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
   const plan=planned.map(n=>m.markers.find(p=>p.name===n)).filter(Boolean).map(p=>({x:p.x/m.width,y:p.y/m.height}));
   if(dest&&!stops.some(p=>p.name===target))plan.push({x:dest.x/m.width,y:dest.y/m.height});
   plan.forEach((p,i)=>{const xx=x+p.x*w,yy=y+p.y*h;ctx.strokeStyle='#76f4dc';ctx.lineWidth=5;ctx.strokeRect(xx-13,yy-13,26,26);if(i===plan.length-1&&dest){ctx.lineWidth=6;ctx.strokeStyle='#00141c';ctx.font='600 23px Inter, sans-serif';ctx.strokeText('Ziel · '+target,xx+24,yy+5,320);text('Ziel · '+target,xx+24,yy+5,23,'#76f4dc',320)}});
   ctx.save();ctx.translate(x,y);drawTrail(ctx,stops,w,h,15);ctx.restore();
   const occupied=[];
   pts.forEach((e,i)=>{
     const px=x+e.place.x*w,py=y+e.place.y*h;
     ctx.save();ctx.translate(px,py);ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);
     ctx.fillStyle=e.place.approx?'#17232d':'#ffcc82';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=e.place.approx?'#ffcc82':'#0b131b';ctx.stroke();
     ctx.translate(-12,-12);ctx.fillStyle=e.place.approx?'#ffcc82':'#0b131b';ctx.fill(new Path2D(tripSoles));ctx.restore();
     const left=px>860,xx=px+(left?-27:27);let yy=py+7;
     while(occupied.some(p=>Math.abs(p[0]-xx)<265&&Math.abs(p[1]-yy)<27))yy+=29;
     occupied.push([xx,yy]);ctx.textAlign=left?'right':'left';ctx.lineWidth=6;ctx.strokeStyle='#0b131b';ctx.font='600 22px Inter, sans-serif';const name=(i+1)+' · '+e.place.name+(e.place.approx?' (ca.)':'');ctx.strokeText(name,xx,yy,260);text(name,xx,yy,22,'#fff',260);ctx.textAlign='left'
   });
   text('Karte · '+m.author+' · CC BY-NC-SA 4.0 · eigene Markierungen',44,1068,20,'#afc1d2');
  }else text('Für diese Karte liegt keine Zeichnung vor.',44,500,34);
  text('Suche  '+dur(s.search)+'     Karte  '+dur(s.location)+'     Spielstart  '+dur(s.seconds)+'     Orte  '+pts.length,44,982,32,'#a6eade');
  text(pts.length?'Fußspuren · '+stops.length+' Stationen':'Noch keine Ortsangaben',44,1027,22,'#b0c5d2');
  imgBtn.disabled=false;imgBtn.onclick=()=>canvas.toBlob(b=>{if(b)download(b,'.png')},'image/png')
 }
 routeView({m,r,s,pts,entries,planned,target,result,route,saveRoute});raidOverview(records,r);if(m){const img=new Image();img.onload=()=>draw(img);img.onerror=()=>draw(null);img.src=m.src}else draw(null)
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
function routeView({m,r,s,pts,entries,planned,target,result,route,saveRoute}){
 if(!m)return;
 const box=document.createElement('aside');box.className='side trip';
 const panel=$('#events').closest('section'),canvas=$('#trace');
 box.innerHTML='<div class="eyebrow">Raid-Logbuch · '+esc(s.role)+'</div><div class="row"><h1>'+esc(s.map)+'</h1><small style="color:var(--orange)">'+esc(result)+'</small></div><div id="pickrow"></div><div class="hint">'+esc([route.mission,...planned,target].filter(Boolean).join(' → '))+'</div><div id="triplog"></div><div id="downloads" class="tools"></div>';
 $('#pickrow',box).append($('#pickraid'),$('#dreload'));$('#downloads',box).append($('#dimage'),$('#dexport'),canvas);canvas.hidden=true;canvas.style.display='none';
 panel.querySelector('.sectionHead').remove();panel.querySelector('p.hint')?.remove();$('#triplog',box).append(...panel.children);
 $screen.className='mapLayout';$screen.innerHTML='<div id="field"><img id="terrain" draggable="false" alt="'+esc(m.name)+'"><div id="tripLayer"></div><div class="float tripkey"><b>Fußspuren</b><span>Zum Verschieben ziehen</span></div><div class="float zoom">'+btn('plus','Vergrößern','id="zin"')+btn('minus','Verkleinern','id="zout"')+btn('fit','Ganze Karte','id="fit"')+btn('map','Normale Karte','data-go="'+m.id+'"')+'</div><div class="mapFooter">'+urlLink('/maps/credits.html',m.author+' · CC BY-NC-SA 4.0')+'</div></div>';
 $screen.append(box);
 const field=$('#field'),img=$('#terrain'),layer=$('#tripLayer');img.src=m.src;
 const plan=[...planned,...(pts.some(e=>e.place.name===target)?[]:[target])].map(n=>m.markers.find(p=>p.name===n)).filter(Boolean).map(p=>({...p,x:p.x/m.width,y:p.y/m.height}));
 const actual=pts.map(e=>e.place);
 if(plan.length) $('.tripkey',field).insertAdjacentHTML('beforeend','<strong>□ Plan</strong>');
 const trail=document.createElement('canvas');trail.className='tripTrail';img.after(trail);
 const evidence=tripEvidence(field,r,pts,editPoint);
 const keybar=$('.tripkey',field);

 function updateStop(i,patch){
  const key=pts[i].originalKey,edits={...route.edits},previous=edits[key]||null;
  if(patch)edits[key]={...previous,...patch};else delete edits[key];
  saveRoute({edits,undoEdit:{key,previous}});
 }
 if(route.undoEdit){
  const undo=document.createElement('button');undo.textContent='Rückgängig';keybar.append(undo);
  undo.onclick=()=>{const {key,previous}=route.undoEdit,edits={...route.edits};if(previous)edits[key]=previous;else delete edits[key];saveRoute({edits,undoEdit:null})};
 }
 function editPoint(i){
  const e=pts[i];
  dialog(title('Station bearbeiten',btn('close','Schließen','data-dismiss'))+'<form class="vstack spaced" id="stopForm"><label>Ort<input name="name" required maxlength="90"></label><label>Notiz<textarea name="note" maxlength="280"></textarea></label><div class="tools"><button class="primary">Speichern</button><button type="button" id="stopReset">Original</button></div></form>');
  const form=$('#stopForm'),name=form.elements.namedItem('name'),note=form.elements.namedItem('note');
  name.value=e.place.name;note.value=e.label;
  form.onsubmit=event=>{event.preventDefault();if(!name.value.trim())return;$('#dialog').close();updateStop(i,{name:name.value.trim(),note:note.value.trim()})};
  $('#stopReset').onclick=()=>{$('#dialog').close();updateStop(i,null)};
 }
 const numbered=(i,p)=>'<span>'+esc((i>=0?(i+1)+' · ':'')+p.name)+'</span>';
 let zoom=1,u=.5,v=.5,x,y,w,h,drag;
 const pins=[];
 function pin(p,label,i){
  const b=document.createElement('button');b.className='tripPin'+(i<0?' goal':p.approx?' footprint approx':' footprint');
  b.innerHTML='<b>'+(i<0?label:tripIcon)+'</b>'+numbered(i,p);
  b.setAttribute('aria-label',(i<0?'Plan':('Station '+(i+1)))+' · '+p.name+(p.approx?' · ungefähr':''));
  let grabbed=null,skip=false;
  if(i>=0){
   evidence.bind(b,i);
   b.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    skip=false;grabbed={id:e.pointerId,x:e.clientX,y:e.clientY,px:p.x,py:p.y};
    b.setPointerCapture(e.pointerId);
   };
   b.onpointermove=e=>{
    if(!grabbed||grabbed.id!==e.pointerId)return;
    const dx=e.clientX-grabbed.x,dy=e.clientY-grabbed.y;
    if(!skip&&Math.hypot(dx,dy)<5)return;
    if(!skip){skip=true;field.classList.add('movingStop');evidence.select(-1)}
    p.x=Math.min(1,Math.max(0,grabbed.px+dx/w));p.y=Math.min(1,Math.max(0,grabbed.py+dy/h));paint();
   };
   const cancel=()=>{if(!grabbed)return;p.x=grabbed.px;p.y=grabbed.py;grabbed=null;field.classList.remove('movingStop');paint()};
   b.onpointercancel=b.onlostpointercapture=cancel;
   b.onpointerup=e=>{
    if(!grabbed||grabbed.id!==e.pointerId)return;
    grabbed=null;field.classList.remove('movingStop');
    if(skip)updateStop(i,{x:p.x,y:p.y,approx:true});
   };
  }
  b.onclick=e=>{if(!skip||!e.detail)focus(p,i);skip=false};layer.append(b);pins.push({b,p,i})
 }
 plan.forEach((p,i)=>pin(p,i===plan.length-1&&p.name===target?'◇':String.fromCharCode(65+i),-1));actual.forEach((p,i)=>pin(p,i+1,i));
 function paint(){
  const W=field.clientWidth,H=field.clientHeight,k=Math.min((W-60)/m.width,(H-140)/m.height)*zoom;
  w=m.width*k;h=m.height*k;x=W/2-u*w;y=H/2-v*h;
  for(const t of [layer,img])Object.assign(t.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px'});
  const ratio=Math.min(2,window.devicePixelRatio||1);
  if(trail.width!==Math.round(W*ratio)||trail.height!==Math.round(H*ratio)){trail.width=Math.round(W*ratio);trail.height=Math.round(H*ratio)}
  const ctx=trail.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);ctx.translate(x,y);
  const footprints=[];
  drawTrail(ctx,actual,w,h,Math.max(16,Math.min(23,W/75)),footprints);
  const taken=pins.map(({p})=>[p.x*w-18,p.y*h-18,p.x*w+18,p.y*h+18]);
  for(const {b,p} of pins){
   const X=p.x*w,Y=p.y*h;b.style.left=X+'px';b.style.top=Y+'px';const l=$('span',b);l.hidden=false;let best=null;
   const a=l.offsetWidth,d=l.offsetHeight;
   for(const [dx,dy] of [[24,-d/2],[-a-24,-d/2],[24,12],[-a-24,12],[24,-d-12],[-a-24,-d-12]]){
    const L=X+dx,T=Y+dy;if(L+x<0||L+x+a>W||T+y<0||T+y+d>H||taken.some(([i,j,k,q])=>L<k&&L+a>i&&T<q&&T+d>j))continue;
    let covered=0;
    for(const [fx,fy] of footprints)if(fx>=L-9&&fx<=L+a+9&&fy>=T-9&&fy<=T+d+9)covered++;
    if(!best||covered<best.covered)best={dx,dy,L,T,covered};
    if(!covered)break;
   }
   l.hidden=!best;
   if(best){
    const {dx,dy,L,T}=best;
    taken.push([L-2,T-2,L+a+2,T+d+2]);l.style.left=dx+'px';l.style.top=dy+'px';
   }
  }
 }
 function focus(p,i){evidence.select(i);u=p.x;v=p.y;zoom=Math.max(zoom,2.1);paint();all('.tripRow').forEach(b=>b.classList.toggle('chosen',+b.dataset.num===i));$('.tripRow.chosen')?.scrollIntoView({block:'nearest'})}
 const rows=all('#events .todo');const notes=entries.filter(e=>e.source!=='Spielprotokoll');
 rows.forEach((row,j)=>{const e=notes[j],i=pts.indexOf(e);if(i<0)return;const b=document.createElement('button');b.className='tripRow';b.dataset.num=i;b.innerHTML='<b>'+(i+1)+'</b><span>'+esc(e.place.name)+'</span><small>'+esc(tripTime(e))+'</small>';b.classList.toggle('approx',!!e.place.approx);evidence.bind(b,i);b.onclick=()=>focus(e.place,i);row.replaceWith(b)});
 $('#fit').onclick=()=>{evidence.select(-1);zoom=1;u=v=.5;paint()};const scale=f=>{zoom=Math.max(.7,Math.min(8,zoom*f));paint()};
 $('#zin').onclick=()=>scale(1.3);$('#zout').onclick=()=>scale(1/1.3);
 field.onwheel=e=>{e.preventDefault();const rect=field.getBoundingClientRect(),px=(e.clientX-rect.left-x)/w,py=(e.clientY-rect.top-y)/h,old=zoom;scale(Math.exp(-Math.sign(e.deltaY)*.17));u+=(px-u)*(1-old/zoom);v+=(py-v)*(1-old/zoom);paint()};
 field.onpointerdown=e=>{if(e.button||e.target.closest('button,a,.float,.tripEvidence'))return;drag=[e.clientX,e.clientY,u,v];field.setPointerCapture(e.pointerId)};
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

