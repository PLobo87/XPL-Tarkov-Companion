'use strict';
// Original XPL miniatures. Local units are metres, origin at shelf level.
const medicalIcons = new Map(Object.entries(typeof stockRenders==='undefined'?{}:stockRenders));
if(medicalIcons.has('Wasser'))medicalIcons.set('Water',medicalIcons.get('Wasser'));
function makeMedicalStock(T, renderer){
 const models=new Map();
 let seed=762;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 // Reuse a grain layer instead of painting 23,000 flecks for every material.
 const grain=document.createElement('canvas');grain.width=512;grain.height=320;
 const noise=grain.getContext('2d');
 for(let n=0;n<23000;n++){
  noise.fillStyle=random()<.5?'#fff9de24':'#1a120c28';
  noise.fillRect(random()*512,random()*320,random()*2+1,1.3);
 }
 function surface(color,fabric=false,print=null){
  const c=document.createElement('canvas');c.width=512;c.height=320;
  const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,512,320);
  if(print)print(g);
  if(fabric){
   g.fillStyle='#0a090627';
   for(let y=0;y<320;y+=4)g.fillRect(0,y,512,1);
   for(let x=0;x<512;x+=3)g.fillRect(x,0,1,320);
  }
  g.drawImage(grain,0,0);
  if(!fabric)for(let n=0;n<95;n++){
   g.fillStyle='#fff4c561';g.fillRect(random()*512,random()*320,random()*17,.8)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:fabric?.94:.54,bumpMap:map,bumpScale:fabric?.0012:.00035})
 }
 const metal=new T.MeshStandardMaterial({color:0xb1a492,metalness:.48,roughness:.48});
 const coal=surface('#292b26',true),web=surface('#625c46',true),canvas=surface('#817959',true);
 const orange=surface('#da6523'),rim=surface('#ac4219'),gauze=surface('#f3e7cf',true);
 function stamp(label,sub,bg,ink,fabric){
  return surface(bg,fabric,g=>{
   g.fillStyle=ink;g.strokeStyle=ink;g.lineWidth=5;
   g.strokeRect(13,13,486,294);
   g.font='bold 34px Arial';g.fillText('XPL    /    MED',36,63);
   g.fillRect(36,83,440,4);
   g.font='900 134px Arial';g.fillText(label,29,212,443);
   g.font='bold 30px monospace';g.fillText(sub,36,275,441);
   for(let x=410;x<476;x+=6)g.fillRect(x,35,random()*4+1,32)
  })
 }
 function mesh(p,geo,mat,x,y,z){
  const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o
 }
 // Project subdivided edges onto a rounded cuboid, keeping planar UVs.
 function block(p,m,x,y,z,w,h,d,r=.004){
  r=Math.min(r,w*.48,h*.48,d*.48);
  const geo=new T.BoxGeometry(w,h,d,5,5,4),pos=geo.attributes.position;
  const lim=new T.Vector3(w/2-r,h/2-r,d/2-r),min=lim.clone().negate();
  for(let i=0;i<pos.count;i++){
   const v=new T.Vector3().fromBufferAttribute(pos,i),a=v.clone().clamp(min,lim);
   v.sub(a).setLength(r).add(a);pos.setXYZ(i,v.x,v.y,v.z)
  }
  geo.computeVertexNormals();return mesh(p,geo,m,x,y,z)
 }
 function patch(p,m,x,y,z,w,h){mesh(p,new T.PlaneGeometry(w,h),m,x,y,z)}
 const kit=new T.Group();
 block(kit,rim,0,.159,0,.472,.314,.133,.029);
 block(kit,orange,0,.16,.042,.468,.312,.091,.032);
 block(kit,orange,0,.16,-.052,.467,.308,.064,.021);
 for(const x of [-.143,.143]){
  block(kit,rim,x,.313,.006,.085,.025,.089);
  block(kit,orange,x,.305,.039,.068,.035,.057);
  block(kit,rim,x,.014,0,.09,.028,.096)
 }
 for(const x of [-.206,.206])for(let k=0;k<8;k++)block(kit,orange,x,.072+k*.025,.088,.034,.009,.009,.003);
 patch(kit,stamp('AI-2','K  02   /   FIELD','#e57430','#582b18',false),0,.158,.088,.326,.203);
 models.set('AI-2',kit);
 const pouch=new T.Group();
 block(pouch,canvas,0,.17,0,.51,.34,.21,.062);
 block(pouch,coal,0,.17,.047,.516,.337,.044,.021);
 block(pouch,web,0,.17,.094,.502,.33,.109,.045);
 block(pouch,canvas,0,.164,.144,.45,.264,.063,.029);
 for(const x of [-.183,.183]){
  block(pouch,web,x,.17,.17,.05,.302,.027,.009);
  for(const y of [.074,.165,.254])block(pouch,coal,x,y,.186,.055,.025,.013);
 }
 block(pouch,web,0,.351,0,.219,.026,.046);
 for(const x of [-.109,.109])block(pouch,web,x,.332,0,.029,.064,.046);
 block(pouch,metal,.21,.328,.085,.027,.073,.014).rotation.z=-.42;
 patch(pouch,stamp('CMS','03  /  COMPACT','#393b2e','#efe1bc',true),0,.17,.177,.257,.16);
 for(let n=0;n<12;n++)for(const side of [-1,1])block(pouch,metal,side*.238,.045+n*.023,.086,.009,.009,.008,.002);
 for(const side of [-1,1])block(pouch,web,side*.148,.169,.175,.012,.245,.01,.003);
 block(pouch,metal,.21,.286,.088,.015,.053,.013,.003).rotation.z=-.42;
 models.set('CMS',pouch);
 if(typeof makeContainers==='function')makeContainers(T,models,{block,patch,surface,metal,coal,web});
 const roll=new T.Group();
 const wrap=surface('#c9b99a',false,g=>{
  g.fillStyle='#365655';g.fillRect(0,0,512,30);g.fillRect(0,290,512,30);
  g.fillStyle='#284340';g.font='900 55px Arial';g.fillText('BANDAGE',179,167,158);
  g.font='bold 23px monospace';g.fillText('XPL   /   GAUZE',191,224,134)
 });
 mesh(roll,new T.CylinderGeometry(.137,.139,.405,40),gauze,0,.203,0);
 mesh(roll,new T.CylinderGeometry(.14,.14,.255,48,1,true),wrap,0,.212,0).rotation.y=Math.PI+.10;
 const end=surface('#e9deca',true,g=>{
  g.strokeStyle='#897a6080';g.lineWidth=2;
  for(let r=31;r<258;r+=7){g.beginPath();g.ellipse(256,160,r,r*.625,0,0,Math.PI*2);g.stroke()}
  g.fillStyle='#4b4336';g.beginPath();g.ellipse(256,160,29,18,0,0,Math.PI*2);g.fill()
 });
 mesh(roll,new T.CircleGeometry(.137,48),end,0,.406,0).rotation.x=-Math.PI/2;
 models.set('Bandage',roll);
 if(typeof makeProvisions==='function'){
  for(const [name,model] of makeProvisions(T,{mesh,block,surface}))models.set(name,model)
 }
 if(typeof makeShelfStock==='function')makeShelfStock(T,models,{block,patch,surface,metal,coal,web,mesh,stamp});
 // Bake once with the room's existing WebGL context. No downloads or animation loop.
 if([...models.keys()].some(name=>!medicalIcons.has(name))){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.37,.37,.325,-.325,.01,8);
  scene.add(new T.HemisphereLight(0xfff8ea,0xccc1aa,1.58));
  for(const [x,y,z,power,color] of [[-2,4,3,2.1,0xffefd7],[2,2,-3,3,0xd1e8ff]]){
   const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l)
  }
  const target=new T.WebGLRenderTarget(384,336,{samples:4});
  target.texture.colorSpace=T.SRGBColorSpace;
  const bytes=new Uint8Array(384*336*4);
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  try{
   renderer.setClearColor(0,0);renderer.setRenderTarget(target);
   for(const [name,obj] of models){
    if(medicalIcons.has(name)&&!['CMS','Wasser','Tarker'].includes(name)&&!obj.userData.dimensions)continue;
    const c=document.createElement('canvas');c.width=384;c.height=336;
    const g=c.getContext('2d'),im=g.createImageData(384,336);
    const h=obj.userData.height,y=h?h/2:name==='Bandage'?.2:.17;
    camera.position.set(h?.58:name==='Bandage'?.24:1.24,1.26,3);camera.lookAt(0,y,0);
    camera.zoom=1;camera.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(obj).applyMatrix4(camera.matrixWorldInverse);
    const extent=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    camera.translateX(center.x);camera.translateY(center.y);
    camera.zoom=Math.min(3,.665/extent.x,.575/extent.y);camera.updateProjectionMatrix();
    renderer.setRenderTarget(target);scene.add(obj);renderer.render(scene,camera);scene.remove(obj);renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(target,0,0,384,336,bytes);
    for(let i=0;i<336;i++)im.data.set(bytes.subarray(i*1536,(i+1)*1536),(335-i)*1536);
    g.putImageData(im,0,0);medicalIcons.set(name,c.toDataURL('image/webp',.94))
   }
  }finally{renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);target.dispose()}
 }
 if(medicalIcons.has('Wasser'))medicalIcons.set('Water',medicalIcons.get('Wasser'));
 return models
}
