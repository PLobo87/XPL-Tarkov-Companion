'use strict';
// Metres, Y up. Static batches and on-demand rendering keep the game GPU free at rest.
function createStockRoom(host,openShelf){
 const T=window.THREE,canvas=host.querySelector('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.045,35);
 scene.background=new T.Color(0x171d1d);scene.fog=new T.FogExp2(0x1d2829,.034);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 let slot=null;const stockParts=[],hiddenMatrix=new T.Matrix4().makeScale(0,0,0);
 const V=(...a)=>new T.Vector3(...a),mats=new Map(),batches=new Map(),targets=[],badges=[];
 let seed=391;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 function texture(kind){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d'),wood=kind==='wood';
  g.fillStyle='#ccc';g.fillRect(0,0,512,512);
  for(let i=0;i<38000;i++){
   g.fillStyle=rnd()<.5?'rgba(255,255,255,.18)':'rgba(22,18,12,.13)';
   g.fillRect(rnd()*512,rnd()*512,wood?rnd()*62:1+rnd()*3,wood?.55:1+rnd()*2);
  }
  for(let i=0;i<130;i++){
   g.fillStyle='rgba(22,18,12,.065)';g.fillRect(rnd()*512,rnd()*512,wood?rnd()*300:rnd()*15,wood?1:rnd()*85);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 }
 const grain=texture('wood'),stone=texture('stone');
 const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16);
 function shape(parent,x,y,z,w,h,d,color,kind='',rot=0,geo=cube){
  const key=kind+color+(geo===cube?'b':'c');
  if(!mats.has(key))mats.set(key,kind==='lit'?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.83,map:kind==='wood'?grain:kind==='stone'?stone:null}));
  if(!batches.has(key))batches.set(key,{geo,mat:mats.get(key),items:[]});
  const obj=new T.Object3D();obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=rot;
  obj.userData.slot=slot;parent.add(obj);batches.get(key).items.push(obj);return obj
 }
 const box=(...a)=>shape(scene,...a);
 function cylinder(p,x,y,z,r,h,col,axis='y'){
  const o=shape(p,x,y,z,r*2,h,r*2,col,'',0,tube);
  if(axis==='x')o.rotation.z=Math.PI/2;if(axis==='z')o.rotation.x=Math.PI/2;return o
 }
 function sign(p,str,x,y,z,w,h,bg,ink,size=72){
  const c=document.createElement('canvas');c.width=768;c.height=Math.max(64,Math.round(768*h/w));
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='900 '+Math.min(size,c.height*.77)+'px Arial,sans-serif';g.fillText(str,384,c.height*.52,716);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}));o.position.set(x,y,z);p.add(o);return o
 }
 function bulb(x,y,z,color,power,range){
  const l=new T.PointLight(color,power,range,1.7);l.position.set(x,y,z);scene.add(l)
 }
 scene.add(new T.HemisphereLight(0xd1e3ef,0x827469,.63));
 const key=new T.SpotLight(0xffdfa5,76,14,1.12,.6,1.55);
 key.position.set(.3,3.55,.55);key.target.position.set(0,.1,-1.9);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0003;key.shadow.normalBias=.015;scene.add(key,key.target);
 bulb(-2.9,2.8,-1.2,0xffbb76,10,5);bulb(2.8,2.7,-1.4,0x9bcee2,12,5);bulb(0,2.87,-4,0x94ede7,4,3);
 // Concrete shell, expansion joints and a worn painted dado.
 for(let i=-5;i<5;i++)for(let j=-5;j<6;j++)box(i+.5,-.065,j+.5,.993,.13,.993,[0x777570,0x716f68,0x696b67][Math.floor(rnd()*3)],'stone');
 box(0,3.98,.4,10,.22,11,0x686963,'stone');
 for(const side of [-1,1]){
  box(side*4.74,1.95,0,.16,4,11,0x999991,'stone');
  box(side*4.64,.69,0,.06,1.38,11,0x435b58,'stone');
  for(let i=0;i<15;i++)box(side*1.05,.005,4-i*.56,.045,.009,.39,0xbca467,'stone');
  for(let i=0;i<3;i++){
   const x=side*(2.6+i*.25);cylinder(scene,x,3.56,-.1,.065+i*.018,10,i===1?0x965039:0x545f60,'z');
   for(let j=-4;j<=4;j+=2)cylinder(scene,x,3.56,j,.095+i*.018,.07,0x292f30,'z')
  }
 }
 for(let i=-5;i<5;i++){
  box(i+.5,1.96,-4.85,.994,4,.16,0x96948a,'stone');box(i+.5,.71,-4.74,.994,1.42,.08,0x405652,'stone')
 }
 for(const z of [-4,-1.5,1.1,3.55]){
  box(0,3.74,z,9.5,.23,.16,0x363e40);box(0,3.62,z,9.5,.04,.28,0x495457)
 }
 for(const z of [-2.45,.62,3.5]){
  for(const x of [-.64,.64])cylinder(scene,x,3.52,z,.012,.7,0x232a28);
  box(0,3.19,z,1.72,.12,.32,0x313634);
  box(0,3.115,z,1.57,.04,.24,0xffebbd,'lit');
  box(0,3.18,z+.165,1.5,.045,.01,0xffe8ba,'lit')
 }
 // Rear service door and its inset panels.
 box(0,1.32,-4.62,1.83,2.64,.23,0x252f30);
 box(0,1.28,-4.48,1.58,2.52,.1,0x526866,'stone');
 for(const y of [.56,1.79])box(0,y,-4.4,1.31,.94,.05,0x334947,'stone');
 sign(scene,'07',0,1.83,-4.366,1.13,.86,'transparent','#c9cec0',452);
 sign(scene,'X P L    /    S T O R A G E',0,2.77,-4.55,1.78,.21,'#202928','#d3dfce',54);
 box(0,2.98,-4.42,.72,.065,.13,0xabf8e5,'lit');box(.58,1.1,-4.3,.26,.05,.07,0xc3b398);
 for(const x of [-1.15,1.15])cylinder(scene,x,1.68,-4.57,.045,3.36,0x825743);
 const palette=[0xb19a69,0x58664a,0x817862,0x9c653e,0x5b7377,0x4a5453];
 function crate(p,x,y,z,w,h,d,col){
  const b=(...a)=>shape(p,...a);
  b(x,y+h/2,z,w,h,d,col,'wood');b(x,y+h*.83,z,w+.025,.055,d+.025,0x353d39);
  for(const j of [-1,1])b(x+j*w*.35,y+h/2,z+d/2,.036,h,.026,0x343835);
  b(x,y+h*.55,z+d/2+.01,w*.26,h*.2,.018,0xc8b78f)
 }
 const medical=typeof makeMedicalStock==='function'?makeMedicalStock(T,renderer):new Map();
 const display=[];
 function rack(i,x,z,angle,w){
  const p=new T.Group();p.position.set(x,0,z);p.rotation.y=angle;scene.add(p);
  const b=(...a)=>shape(p,...a),accent=['#f6ca80','#f8a384','#abd5df','#c3d99c'][i];
  for(const a of [-1,1])for(const k of [-1,1]){
   b(a*w/2,1.32,k*.39,.082,2.64,.085,0x3d4643);
   b(a*w/2,.08,k*.39,.14,.16,.15,0x242c29)
  }
  for(let n=0;n<4;n++){
   const y=.16+n*.59;
   b(0,y,0,w,.087,.86,0xa5855e,'wood');b(0,y-.058,.404,w,.053,.045,0x46382b);
   for(const a of [-1,1])cylinder(p,a*(w/2-.09),y,.44,.018,.02,0xc2b9a7,'z');
   if(i===1&&medical.size){
    const name=['Bandage','AI-2','CMS','Bandage'][n],model=medical.get(name);
    const count=n===0?5:4;
    for(let k=0;k<count;k++){
     const item=model.clone();
     item.position.set((k-(count-1)/2)*(name==='Bandage'?.46:.61),y+.045,.14+.044*Math.sin(k*13+n));
     item.rotation.y=.18+Math.sin(k*17+n)*.16;
     item.visible=false;p.add(item);display.push({item,name,index:k+(n===3?5:0)})
    }
    continue
   }
   const count=i===3?2:n===0?3:i===0?8:4,step=(w-.17)/count;
   for(let j=0;j<count;j++){
    slot={rack:i,level:(j*4+n)/(count*4)};
    const xx=(j-(count-1)/2)*step,yy=y+.047,zz=.04+rnd()*.13,h=.28+rnd()*.19,col=palette[Math.floor(rnd()*palette.length)];
    if(i===0&&n>0){
     const r=step*.35;cylinder(p,xx,yy+h*.43,zz,r,h*.86,col);
     cylinder(p,xx,yy+h*.43,zz,r+.004,h*.39,[0xa54b2d,0xc7b97e,0x3f706b][j%3]);
     cylinder(p,xx,yy+h*.86,zz,r+.006,.025,0xbcb8a0)
    }else if(i===1&&n>0){
     b(xx,yy+h/2,zz,step*.85,h,.37,j%2?0x9d4232:0xc3ba9f);
     b(xx,yy+h/2,zz+.19,.15,.045,.008,0xf6e9ce);b(xx,yy+h/2,zz+.19,.045,.15,.008,0xf6e9ce)
    }else if(i===3&&n>0){
     b(xx,yy+.2,zz,step*.64,.4,.35,col);b(xx,yy+.17,zz+.19,step*.47,.23,.13,0x444e43);
     for(const a of [-1,1])b(xx+a*step*.21,yy+.22,zz+.26,.036,.38,.028,0x242e29)
    }else crate(p,xx,yy,zz,step*.91,h,.46,col);
    slot=null
   }
  }
  b(0,2.54,0,w+.08,.095,.94,0x967551,'wood');
  b(0,2.45,.39,w*.9,.03,.045,0xffe2ac,'lit');
  const tag=sign(p,'0'+(i+1)+'   /   '+['PROVIANT','MEDIZIN','MATERIAL','TASCHEN'][i],i===2?.38:i===3?-.38:0,2.68,.45,i>1?w*.69:w*.87,.31,'#162122',accent,79);
  const hit=new T.Mesh(new T.BoxGeometry(w,2.8,.98),new T.MeshBasicMaterial({visible:false}));hit.position.y=1.4;hit.userData.idx=i;p.add(hit);targets.push(hit);badges.push({i,tag})
 }
 rack(0,-3.42,-.24,1.04,2.94);rack(1,3.42,-.24,-1.04,2.94);
 rack(2,-2.72,-3.56,.24,2.85);rack(3,2.72,-3.56,-.24,2.85);
 for(const side of [-1,1]){
  crate(scene,side*2.52,0,1.64,1.03,.53,.73,0x64654a);
  crate(scene,side*2.45,.55,1.64,.83,.37,.61,0x947451)
 }
 for(const [id,{geo,mat,items}] of batches){
  const batch=new T.InstancedMesh(geo,mat,items.length);
  items.forEach((o,i)=>{o.updateWorldMatrix(true,false);batch.setMatrixAt(i,o.matrixWorld);if(o.userData.slot)stockParts.push({batch,i,o,...o.userData.slot})});
  batch.castShadow=!mat.isMeshBasicMaterial;batch.receiveShadow=true;scene.add(batch)
 }
 const ray=new T.Raycaster(),mouse=new T.Vector2(),clamp=T.MathUtils.clamp;
 let yaw=0,pitch=-.065,z=4.42,drag=null,raf=0,tween=null,dead=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function render(){
  raf=0;if(dead||!canvas.clientWidth)return;
  if(tween){
   const a=Math.min(1,(performance.now()-tween.t)/460),k=1-(1-a)**3;
   [yaw,pitch,z]=tween.from.map((v,i)=>v+(tween.to[i]-v)*k);if(a>=1)tween=null;else request()
  }
  cam.position.set(0,1.64,z);cam.rotation.set(pitch,yaw,0,'YXZ');renderer.render(scene,cam)
 }
 function request(){if(!raf&&!dead)raf=requestAnimationFrame(render)}
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2600000/(w*h))));renderer.setSize(w,h,false);
  cam.aspect=w/h;cam.fov=clamp(120/cam.aspect,56,94);cam.updateProjectionMatrix();request()
 }
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
 function move(y,p,d){
  const to=[clamp(y,-1.65,1.65),clamp(p,-.63,.48),clamp(d,-2.65,4.42)];
  tween={from:[yaw,pitch,z],to,t:performance.now()-(reduced.matches?500:0)};request()
 }
 function pick(e){
  const r=canvas.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  ray.setFromCamera(mouse,cam);return ray.intersectObjects(targets,false)[0]?.object.userData.idx
 }
 canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.focus({preventScroll:true});tween=null;drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(!drag){canvas.style.cursor=pick(e)==null?'grab':'pointer';return}
  canvas.style.cursor='grabbing';yaw=clamp(drag[2]+(e.clientX-drag[0])*.004,-1.65,1.65);pitch=clamp(drag[3]+(e.clientY-drag[1])*.003,-.63,.48);request()
 };
 canvas.onpointerup=e=>{if(!drag)return;const click=Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5;drag=null;if(click){const i=pick(e);if(i!=null)openShelf(i)}};
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
 canvas.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();move(yaw,pitch,(tween?.to[2]??z)+Math.sign(e.deltaY)*.55)},{passive:false});
 function action(a){
  if(a==='home')move(0,-.065,4.42);
  else if(a==='left'||a==='right')move(yaw+(a==='left'?.48:-.48),pitch,z);
  else move(yaw,pitch,z+(a==='in'?-1.28:1.28))
 }
 canvas.onkeydown=e=>{const a={ArrowUp:'in',ArrowDown:'out',ArrowLeft:'left',ArrowRight:'right',Home:'home',Escape:'home'}[e.key];if(a){e.preventDefault();action(a)}};
 host.onclick=e=>{const b=e.target.closest('[data-walk]');if(b)action(b.dataset.walk)};
 let previous='',wasTest=false;
 return {sync(counts,fill=null,quantities={}){
  const stamp=JSON.stringify([counts,fill,quantities]);
  if(previous===stamp)return;
  for(const {item,name,index} of display)item.visible=index<(quantities[name]||0);
  if(fill||wasTest||display.length)renderer.shadowMap.needsUpdate=true;
  wasTest=!!fill;
  previous=stamp;
  for(const {batch,i,o,rack,level} of stockParts){
   batch.setMatrixAt(i,!fill||level<Math.min(1,fill[rack]*4)?o.matrixWorld:hiddenMatrix);
   batch.instanceMatrix.needsUpdate=true;
   batch.boundingSphere=null
  }
  for(const {i,tag} of badges){const hit=counts[i];tag.material.opacity=hit===0?.32:1;
   const b=host.querySelector('[data-shelf="'+i+'"]');b.querySelector('b').textContent=hit;b.disabled=!hit}
  request()
 },destroy(){
  dead=true;ro.disconnect();cancelAnimationFrame(raf);const seen=new Set();
  scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();for(const x of [o.geometry,o.material?.map,o.material,o.shadow])if(x&&!seen.has(x)){seen.add(x);x.dispose?.()}});
  for(const model of medical.values())model.traverse(o=>{
   for(const resource of [o.geometry,o.material?.map,o.material])if(resource&&!seen.has(resource)){seen.add(resource);resource.dispose()}
  });
  renderer.dispose();renderer.forceContextLoss()
 }}
}

