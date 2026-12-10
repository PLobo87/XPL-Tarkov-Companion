'use strict';
// Metres, Y up. Static batches and on-demand rendering keep the game GPU free at rest.
function createStockRoom(host,openShelf,openContainer){
 const T=window.THREE,canvas=host.querySelector('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.045,35);
 scene.background=new T.Color(0x171d1d);scene.fog=new T.FogExp2(0x1d2829,.034);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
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
  parent.add(obj);batches.get(key).items.push(obj);return obj
 }
 const box=(...a)=>shape(scene,...a);
 function cylinder(p,x,y,z,r,h,col,axis='y'){
  const o=shape(p,x,y,z,r*2,h,r*2,col,'',0,tube);
  if(axis==='x')o.rotation.z=Math.PI/2;if(axis==='z')o.rotation.x=Math.PI/2;return o
 }
 function sign(p,str,x,y,z,w,h,bg,ink,size=72){
  const c=document.createElement('canvas');c.width=768;c.height=Math.max(64,Math.round(768*h/w));
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.min(size,c.height*.78)+'px "Bahnschrift","Arial",sans-serif';
  for(let i=0;i<4200;i++){g.fillStyle=rnd()<.5?'#28160424':'#fff4d42a';g.fillRect(rnd()*768,rnd()*c.height,rnd()*12,1)}
  g.fillStyle=ink;g.fillText(str,384,c.height*.52,685);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}));o.position.set(x,y,z);p.add(o);return o
 }
 function bulb(x,y,z,color,power,range){
  const l=new T.PointLight(color,power,range,1.7);l.position.set(x,y,z);scene.add(l)
 }
 scene.add(new T.HemisphereLight(0xd1e3ef,0x827469,.63));
 const key=new T.SpotLight(0xffdfa5,43,14,1.12,.6,1.55);
 key.position.set(-.37,2.95,1.14);key.target.position.set(0,.1,-1.9);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0003;key.shadow.normalBias=.015;scene.add(key,key.target);
 // Retrofitted basement. Use continuous surfaces so stains cross old paint and seams.
 const aft=-10.8,entry=5.08,stop=aft+3.55,halfBeam=2.84;
 bulb(-1.3,2.77,.6,0xffbb76,5,4);bulb(1.34,2.77,.6,0xaecbd6,7,4);
 bulb(-.42,2.82,-4.55,0xffdca2,14,6);bulb(.78,2.78,aft+1,0xffb264,6,4);
 function slab(w,h,x,y,z,angle,floor=false){
  const c=document.createElement('canvas'),g=c.getContext('2d');
  const W=c.width=1536,H=c.height=floor?768:448;
  g.fillStyle=floor?'#70695d':'#968977';g.fillRect(0,0,W,H);
  if(!floor){g.fillStyle='#45514b';g.fillRect(0,266,W,H-266)}
  for(let i=0;i<220;i++){
   const u=rnd()*W,v=rnd()*H,r=10+rnd()*116;
   const grad=g.createRadialGradient(u,v,0,u,v,r);
   grad.addColorStop(0,rnd()<.6?'#20170f40':'#f6edd62c');grad.addColorStop(1,'#36291a00');
   g.fillStyle=grad;g.fillRect(u-r,v-r,r*2,r*2)
  }
  for(let i=0;i<22000;i++){
   g.fillStyle=rnd()<.5?'#150d082e':'#f9eed934';
   g.fillRect(rnd()*W,rnd()*H,rnd()*3+1,rnd()*2+1)
  }
  if(!floor){
   for(let j=0;j<20;j++){
    const u=rnd()*W,v=rnd()*H;
    for(let k=0;k<95;k++){
     g.fillStyle=rnd()<.7?'#bfad92a0':'#594b3d90';
     g.fillRect(u+(rnd()-rnd())*40,v+(rnd()-rnd())*28,2+rnd()*8,1+rnd()*5)
    }
    for(let k=0;k<12;k++){g.fillStyle='#301c0e18';g.fillRect(u+rnd()*27,v,1+rnd()*4,rnd()*120)}
   }
   for(let j=0;j<9;j++){
    const u=rnd()*W;g.fillStyle='#30251c90';g.fillRect(u,0,2,H);
    g.fillStyle='#d9cdbf50';g.fillRect(u+2,0,2,H)
   }
  }else{
   for(let j=0;j<6;j++){g.fillStyle='#21190f58';g.fillRect(j*302,0,2,H)}
   for(let j=0;j<3;j++){g.fillStyle='#21190f58';g.fillRect(0,115+j*263,W,2)}
   for(let i=0;i<2600;i++){
    g.fillStyle='#ded1ac16';g.fillRect(rnd()*W,H/2+(rnd()-rnd())*115,2+rnd()*32,rnd()*3)
   }
  }
  for(let i=0;i<24;i++){
   let u=rnd()*W,v=rnd()*H;g.beginPath();g.moveTo(u,v);
   for(let k=0;k<19;k++){u+=rnd()*9-3;v+=rnd()*8-2;g.lineTo(u,v)}
   g.strokeStyle='#271f185d';g.lineWidth=.6+rnd()*1.1;g.stroke()
  }
  const shade=g.createLinearGradient(0,0,0,H);
  shade.addColorStop(0,'#110e0b99');shade.addColorStop(.4,'#0000');shade.addColorStop(.62,'#0000');shade.addColorStop(1,'#160f08ae');
  g.fillStyle=shade;g.fillRect(0,0,W,H);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const wall=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.97,bumpMap:map,bumpScale:.013}));
  wall.receiveShadow=true;wall.position.set(x,y,z);wall.rotation.y=angle;
  if(floor)wall.rotation.set(-Math.PI/2,0,Math.PI/2);
  scene.add(wall)
 }
 slab(17,5.75,0,0,-2.5,0,true);
 slab(17,4,-halfBeam,1.98,-2.5,Math.PI/2);
 slab(17,4,halfBeam,1.98,-2.5,-Math.PI/2);
 slab(5.75,4,0,1.98,aft,0);
 box(0,3.55,-2.5,5.8,.26,17,0x524b42,'stone');
 for(const z of [3.8,.02,-3.78,-7.95])box(0,3.32,z,5.78,.27,.39,0x696253,'stone');
 for(const x of [-2.46,-2.21,1.95]){
  cylinder(scene,x,3.04,-2.5,x>0?.046:.083,16.55,x===-2.46?0x79462d:0x555550,'z');
  for(let z=-10;z<5;z+=2.63)cylinder(scene,x,3.04,z,.098,.064,0x2d302c,'z')
 }
 function wire(points,r=.014,color=0x1e1e19){
  const path=new T.CatmullRomCurve3(points.map(x=>V(...x)));
  const o=new T.Mesh(new T.TubeGeometry(path,42,r,6,false),new T.MeshStandardMaterial({color,roughness:.87}));scene.add(o)
 }
 wire([[-2.65,2.98,4],[-1.85,2.84,2.84],[-.66,3.12,2.28],[.84,2.79,1.95],[2.68,3.13,1.52]]);
 wire([[-2.67,3,3.9],[-1.9,2.78,2.8],[-.66,3.1,2.28],[.94,2.68,1.61],[2.7,3.13,1.5]],.009,0x6a4626);
 wire([[2.58,2.88,4],[2.28,2.71,1],[2.53,3.12,-1.7],[2.33,2.66,-3.8],[2.46,3.09,-6],[2.67,2.4,-9.6]]);
 for(const [x,z,y] of [[-.66,2.28,2.81],[.57,-3.27,2.74],[-.29,-8.33,2.96]]){
  cylinder(scene,x,(3.36+y)/2,z,.014,3.36-y,0x28251e);
  const shade=new T.Mesh(new T.CylinderGeometry(.066,.265,.14,28,1,true),new T.MeshStandardMaterial({color:0x37423b,side:T.DoubleSide}));
  shade.position.set(x,y,z);scene.add(shade);
  cylinder(scene,x,y-.065,z,.236,.014,0xffdfaa);
  box(x,y-.092,z,.102,.093,.1,0xffdfa1,'lit')
 }
 box(.11,3.07,-.52,1.44,.09,.19,0x474538);
 box(.11,3.013,-.52,1.3,.025,.062,0xffedcd,'lit');
 // Old wooden utility door with a patched panel and mismatched boards.
 box(-.29,1.23,aft+.08,1.67,2.46,.15,0x2e2c22);
 for(let i=0;i<7;i++)box(-.91+i*.205,1.16,aft+.177,.2,2.32,.08,[0x59523d,0x61583d,0x494937][i%3],'wood');
 for(const y of [.32,1.98])box(-.29,y,aft+.24,1.48,.126,.055,0x463929,'wood');
 box(-.31,1.2,aft+.245,.109,2.05,.053,0x655339,'wood').rotation.z=-.66;
 box(.26,1.05,aft+.31,.2,.043,.074,0xa49772);
 box(1.06,1.67,aft+.15,.65,.83,.21,0x555a51,'stone');
 for(let i=0;i<5;i++)box(1.06,1.84+i*.032,aft+.26,.43,.015,.022,0x232627);
 wire([[1.21,2.09,aft+.13],[1.3,2.45,aft+.12],[2.45,2.71,aft+.12],[2.67,2.41,-9.6]],.024);
 for(const side of [-1,1]){
  for(let k=0;k<3;k++){
   const board=box(side*(2.43-.12*k),1.04,-7.32+k*.16,.18,2.08+k*.18,.074,0x85603a,'wood');
   board.rotation.z=side*(.18+k*.042);board.rotation.y=k*.31
  }
  for(let k=0;k<46;k++){
   const r=.012+rnd()*.047;
   box(side*(1.12+rnd()*1.52),.007,rnd()*14-10,r,.012,r*.79,0x756b56,'stone').rotation.y=rnd()*3
  }
 }

 function crate(p,x,y,z,w,h,d,col){
  const b=(...a)=>shape(p,...a);
  b(x,y+h/2,z,w,h,d,col,'wood');b(x,y+h*.83,z,w+.025,.055,d+.025,0x353d39);
  for(const j of [-1,1])b(x+j*w*.35,y+h/2,z+d/2,.036,h,.026,0x343835);
  b(x,y+h*.55,z+d/2+.01,w*.26,h*.2,.018,0xc8b78f)
 }
 const medical=typeof makeMedicalStock==='function'?makeMedicalStock(T,renderer):new Map();
 const display=[],foodSlots=[],shelfSlots=[foodSlots,[],[],[]];
 let foodStamp='';
 function stockFood(quantities){
  if(!foodSlots.length)return;
  const layout=provisionLayout(quantities),stamp=layout.join('|');
  if(stamp===foodStamp)return;
  foodStamp=stamp;
  const stacks=[];
  for(const name of layout){
   const last=stacks.at(-1),model=medical.get(name);
   if(!model)continue;
   const height=model.userData.height+.009;
   if(last?.name===name&&provisionSpecs[name][0]==='can'&&(last.count+1)*height<=.50)last.count++;
   else stacks.push({name,count:1,height})
  }
  foodSlots.forEach((slot,i)=>{
   slot.clear();const stack=stacks[i];if(!stack)return;
   for(let j=0;j<stack.count;j++){
    const obj=medical.get(stack.name).clone();obj.position.y=j*stack.height;
    obj.rotation.y=.12*Math.sin(i*1.83+j*3);slot.add(obj)
   }
  })
 }
 function rack(i,x,z,angle,w){
  const p=new T.Group();p.position.set(x,0,z);p.rotation.y=angle;scene.add(p);
  const b=(...a)=>shape(p,...a),timber=i===1||i===2;
  for(const a of [-1,1])for(const k of [-1,1]){
   b(a*w/2,1.28,k*.39,timber?.104:.061,2.56,timber?.11:.069,timber?0x856343:0x51605c,timber?'wood':'');
   if(timber)for(let j=0;j<4;j++)cylinder(p,a*w/2,.154+j*.59,k*.451,.014,.013,0x32271f,'z');
   else for(let j=0;j<26;j++)b(a*w/2,.13+j*.09,k*.427,.019,.042,.005,0x202827);
   b(a*w/2,.08,k*.39,.14,.16,.15,0x242c29)
  }
  for(let n=0;n<4;n++){
   const y=.16+n*.59;
   if(timber){
    for(let j=0;j<3;j++)b(0,y,.285*(j-1),w+.08+rnd()*.068,.082,.276,[0x866342,0x9b7852,0x705238][(j+n)%3],'wood');
    for(const a of [-1,1])b(a*(w/2-.095),y-.089,0,.09,.11,.82,0x725235,'wood')
   }else{
    b(0,y+.016,0,w,.051,.84,0x88866d,'stone');
    b(0,y-.018,.41,w,.082,.035,0x616d63);
    for(let j=0;j<6;j++)b(-w*.4+j*.44,y-.012,.432,.15,.039,.006,j===2?0xa38c52:0xb4a985)
   }
   for(const a of [-1,1])cylinder(p,a*(w/2-.09),y,.44,.018,.02,0xc2b9a7,'z');
   if(i===0&&medical.has('MRE')){
    for(let k=0;k<8;k++){
     const holder=new T.Group();
     holder.position.set((k-3.5)*.35,y+.045,.16+.038*Math.cos(k*11+n));
     holder.rotation.y=-.14+.105*Math.sin(k*7+n);
     p.add(holder);foodSlots.push(holder)
    }
    continue
   }
   if(i>0){
    const count=i===3?4:5;
    for(let k=0;k<count;k++){
     const holder=new T.Group();
     holder.position.set((k-(count-1)/2)*(i===3?.64:.538),y+.045,.115+.025*Math.cos(k*11+n));
     holder.rotation.y=.065*Math.sin(k*7+n);
     p.add(holder);shelfSlots[i].push(holder)
    }
   }
  }
    b(0,2.48,0,w+.08,.076,.88,timber?0x876944:0x61665c,timber?'wood':'stone');
  if(timber){
   b(0,1.29,-.39,.113,3.55,.055,0x664a31,'wood').rotation.z=-.88;
   b(-.53,2.66,-.08,.76,.29,.51,0x836744,'wood');
   b(-.53,2.66,.182,.095,.29,.017,0x443c2e)
  }else{
   b(0,1.24,-.41,w-.05,2.44,.035,0x485650,'stone');
   b(.42,2.65,-.04,.89,.24,.56,0x78603f,'wood');
   b(.54,2.65,.249,.23,.115,.013,0xc3b28c)
  }
  const tag=sign(p,['Proviant','Medizin','Material','Taschen'][i],[-.33,.24,.14,-.27][i],2.386,.472,1.23,.322,timber?'#d1bd8b':'#c4b695','#302818',119);
  tag.rotation.z=[.039,-.062,.025,-.03][i];
  for(const a of [-1,1])b(tag.position.x+a*.505,2.504,.483,.088,.149,.007,0x968358).rotation.z=a*.21;
  const hit=new T.Mesh(new T.BoxGeometry(w,2.8,.98),new T.MeshBasicMaterial({visible:false}));hit.position.y=1.4;hit.userData.idx=i;p.add(hit);targets.push(hit);badges.push({i,tag})
 }
 rack(0,-2.02,.92,1.37,2.94);rack(1,2.03,.39,-1.33,2.94);
 rack(2,-2.06,-3.47,1.37,2.85);rack(3,2.02,-4.51,-1.36,2.85);
 for(const side of [-1,1]){
  crate(scene,side*2.11,0,-1.72,1.03,.53,.73,0x64654a);
  if(side>0)crate(scene,side*2.16,.55,-1.72,.83,.37,.61,0x947451)
 }
 let inspect=null;
 function arrangeCases(quantities){
  const kinds=typeof xplCases==='undefined'?[]:xplCases.map(a=>a[0]).filter(k=>medical.has(k)&&quantities[k]>0);
  const plan=[];
  for(let n=0;n<18&&plan.length<18;n++)for(const k of kinds)if(n<quantities[k]&&plan.length<18)plan.push(k);
  if(display.map(x=>x.name).join('|')===plan.join('|'))return;
  inspect=null;
  for(const {item,proxy} of display){
   scene.remove(item);targets.splice(targets.indexOf(proxy),1);proxy.geometry.dispose();proxy.material.dispose()
  }
  display.length=0;
  plan.forEach((name,i)=>{
   const item=medical.get(name).clone(),side=i%2?1:-1,row=Math.floor(i/2);
   const [w,h,d]=item.userData.dimensions;
   const scale=Math.min(1.38,.86/w);
   item.position.set(side*1.03,.012,1.14-row*1.09);
   item.rotation.y=-side*(.42+.08*(i%3));item.scale.setScalar(scale);
   const proxy=new T.Mesh(new T.BoxGeometry(w+.02,h+.06,d+.025),new T.MeshBasicMaterial({visible:false}));
   proxy.position.y=(h+.06)/2;proxy.userData.idx=name;proxy.userData.owner=item;
   item.add(proxy);scene.add(item);targets.push(proxy);display.push({item,name,proxy})
  })
 }
 function inspectCase(item){
  if(inspect)return;
  const name=item.userData.idx,lid=item.userData.owner.getObjectByName('lid');
  if(!lid||reduced.matches){openContainer(name);return}
  inspect={name,lid,start:performance.now(),shown:false};request()
 }
 for(const [id,{geo,mat,items}] of batches){
  const batch=new T.InstancedMesh(geo,mat,items.length);
  items.forEach((o,i)=>{o.updateWorldMatrix(true,false);batch.setMatrixAt(i,o.matrixWorld);});
  batch.castShadow=!mat.isMeshBasicMaterial;batch.receiveShadow=true;scene.add(batch)
 }
 const ray=new T.Raycaster(),mouse=new T.Vector2(),clamp=T.MathUtils.clamp;
 let yaw=0,pitch=-.065,z=entry,drag=null,raf=0,tween=null,dead=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function render(){
  raf=0;if(dead||!canvas.clientWidth)return;
  if(inspect){
   const t=Math.max(0,performance.now()-inspect.start),a=Math.min(1,t/390,Math.max(0,(1090-t)/340));
   inspect.lid.rotation.x=-1.52*a*a*(3-2*a);
   if(t>=390&&!inspect.shown){inspect.shown=true;openContainer(inspect.name)}
   if(t>=1090)inspect=null;else request()
  }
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
  const to=[clamp(y,-1.65,1.65),clamp(p,-.63,.48),clamp(d,stop,entry)];
  tween={from:[yaw,pitch,z],to,t:performance.now()-(reduced.matches?500:0)};request()
 }
 function pick(e){
  const r=canvas.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  ray.setFromCamera(mouse,cam);return ray.intersectObjects(targets.filter(x=>!x.userData.owner||x.userData.owner.visible),false)[0]?.object
 }
 canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.focus({preventScroll:true});tween=null;drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(!drag){canvas.style.cursor=pick(e)==null?'grab':'pointer';return}
  canvas.style.cursor='grabbing';yaw=clamp(drag[2]+(e.clientX-drag[0])*.004,-1.65,1.65);pitch=clamp(drag[3]+(e.clientY-drag[1])*.003,-.63,.48);request()
 };
 canvas.onpointerup=e=>{if(!drag)return;const click=Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5;drag=null;if(click){const hit=pick(e);if(hit?.userData.owner)inspectCase(hit);else if(hit)openShelf(hit.userData.idx)}};
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
 canvas.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();move(yaw,pitch,(tween?.to[2]??z)+Math.sign(e.deltaY)*.55)},{passive:false});
 function action(a){
  if(a==='food')move(1.37,-.47,1.34);
  else if(a==='med')move(-1.33,-.18,.88);
  else if(a==='boxes')move(0,-.48,3.54);
  else if(a==='tools')move(1.37,-.43,-3.05);
  else if(a==='bags')move(-1.36,-.43,-4.08);
  else if(a==='home')move(0,-.065,entry);
  else if(a==='left'||a==='right')move(yaw+(a==='left'?.48:-.48),pitch,z);
  else move(yaw,pitch,z+(a==='in'?-1.28:1.28))
 }
 canvas.onkeydown=e=>{const a={ArrowUp:'in',ArrowDown:'out',ArrowLeft:'left',ArrowRight:'right',Home:'home',Escape:'home'}[e.key];if(a){e.preventDefault();action(a)}};
 host.onclick=e=>{const b=e.target.closest('[data-walk]');if(b)action(b.dataset.walk)};
 let previous='';
 return {sync(counts,quantities={}){
  const stamp=JSON.stringify([counts,quantities]);
  if(previous===stamp)return;
  stockFood(quantities);
  for(let rack=1;rack<4;rack++){
   const slots=shelfSlots[rack],plan=rackPlan(quantities,rack,slots.length);
   const capacity=rack===3?4:5;
   if(plan.length<=capacity*2)plan.unshift(...new Array(capacity).fill(null));
   slots.forEach((slot,i)=>{
    const name=plan[i];if(name===slot.userData.article)return;
    slot.clear();slot.userData.article=name;
    if(name&&medical.has(name))slot.add(medical.get(name).clone())
   })
  }
  arrangeCases(quantities);
  renderer.shadowMap.needsUpdate=true;

  const visible=shelfSlots.flat().reduce((s,slot)=>s+slot.children.length,0)+display.filter(x=>x.item.visible).length;
  const total=Object.values(quantities).reduce((s,n)=>s+n,0);
  host.querySelector('.roomGuide').textContent=visible+' von '+total+' Stück im Raum'+(total>visible?' · '+(total-visible)+' weitere in der Liste':'')+' · Ziehen zum Umsehen';
  previous=stamp;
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

