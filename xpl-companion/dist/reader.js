'use strict';
let reader=null,readerHint='';
function installReader(){
 const stop=document.createElement('button');stop.id='readerStop';stop.hidden=true;stop.textContent='Fensterprüfung stoppen';stop.onclick=()=>endReader();$('.right').prepend(stop);
 window.addEventListener('pagehide',()=>endReader());
}
function endReader(note='Fensterprüfung beendet.'){
 const r=reader;reader=null;
 if(r){clearTimeout(r.timer);clearTimeout(r.limit);r.stream?.getTracks().forEach(t=>t.stop());r.video.srcObject=null;r.worker?.terminate();r.canvas.width=0;r.canvas.height=0}
 readerHint=note;updateReader();
}
function updateReader(){
 if(reader&&!needed().length)return endReader('Alle Ziele erledigt. Fensterprüfung beendet.');
 $('#readerStop').hidden=!reader;
 if(!$('#readWindow'))return;
 $('#readWindow').textContent=reader?'Prüfung stoppen':'Tarkov-Fenster wählen';
 $('#readWindow').disabled=!reader&&!needed().length;
 $('#readWindow').onclick=reader?()=>endReader():startReader;
 $('#readerStatus').textContent=reader?(reader.worker?'Aktiv':'Vorbereitung'):'Aus';
 $('#readHint').textContent=readerHint||(!needed().length?'Aktiviere zuerst einen Artikel.':'');
}
async function startReader(){
 if(reader||!needed().length)return;
 const r=reader={video:document.createElement('video'),canvas:document.createElement('canvas'),seen:new Map()};
 const fail=()=>{if(reader===r)endReader('Fensterprüfung nicht verfügbar. Die Fundliste bleibt manuell nutzbar.')};
 readerHint='Nur das Fenster von Escape from Tarkov auswählen.';updateReader();
 try{
  const stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window',frameRate:{ideal:1,max:2}},audio:false,monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'exclude'});
  if(reader!==r){stream.getTracks().forEach(t=>t.stop());return}
  r.stream=stream;const track=stream.getVideoTracks()[0];
  if(track.getSettings().displaySurface!=='window'||!/escape\s*from\s*tarkov/i.test(track.label))return endReader('Das Tarkov-Fenster war nicht eindeutig erkennbar. Freigabe beendet.');
  track.onended=()=>{if(reader===r)endReader()};r.limit=setTimeout(()=>{if(reader===r)endReader('Nach 45 Minuten beendet.')},2700000);
  r.video.muted=true;r.video.srcObject=stream;await r.video.play();if(reader!==r)return;
  const url=p=>new URL('/ocr/'+p,location.href).href;
  const worker=await Tesseract.createWorker('eng',1,{workerPath:url('worker.min.js'),corePath:url('tesseract-core-lstm.wasm.js'),langPath:url('').replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',gzip:true,errorHandler:fail});
  if(reader!==r){worker.terminate();return}
  r.worker=worker;await worker.setParameters({tessedit_pageseg_mode:'11'});if(reader!==r)return;
  async function scan(){
   if(reader!==r)return;
   try{
    const {video:v,canvas:c}=r;
    if(!v.videoWidth||!v.videoHeight||track.readyState!=='live')return fail();
    c.width=Math.min(2304,v.videoWidth);c.height=Math.round(c.width*v.videoHeight/v.videoWidth);
    const ctx=c.getContext('2d');ctx.filter='grayscale(1) contrast(165%)';ctx.drawImage(v,0,0,c.width,c.height);
    const res=await worker.recognize(c);if(reader!==r)return;
    ctx.clearRect(0,0,c.width,c.height);
    const hits=needed().filter(k=>supplies[k].match.test(res.data.text));
    readerHint=hits.length?'Möglicher Treffer · '+hits.map(k=>supplies[k].label).join(', '):'Letzte Prüfung '+new Date().toLocaleTimeString('de-DE')+' · kein Texttreffer';
    for(const id of hits)if(Date.now()-(r.seen.get(id)||0)>60000){r.seen.set(id,Date.now());toast(supplies[id].label+' im Bild? Noch '+(book.wants[id].goal-book.wants[id].have)+' offen.')}
    updateReader();if(reader===r)r.timer=setTimeout(scan,10000)
   }catch{fail()}
  }
  updateReader();scan()
 }catch{fail()}
}
