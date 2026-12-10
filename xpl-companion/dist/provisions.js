'use strict';
// Fictional packaging, drawn locally. The two water names share one mesh.
const provisionSpecs={
 'Condensed milk':['can','МОЛОКО','СГУЩЁННОЕ','380 г','#a5c9d8','#173453',.255],
 'Beef stew':['can','ТУШЁНКА','ГОВЯДИНА','325 г','#9c4729','#f6dfb4',.196],
 'Max Energy':['can','MAX','ENERGY DRINK','250 ml','#222928','#c2d64f',.423],
 'Hot Rod':['can','HOT ROD','ENERGY DRINK','250 ml','#8d2424','#f2e3bf',.424],
 'Milk':['box','МОЛОКО','ПАСТЕРИЗОВАННОЕ','1 л','#e6e1d2','#346491',.456],
 'Apple juice':['box','ЯБЛОКО','СОК ЯБЛОЧНЫЙ','1 л','#819b45','#f4e7c2',.45],
 'Pineapple juice':['box','АНАНАС','НЕКТАР','1 л','#e0a230','#3e491f',.45],
 'Green tea':['bottle','GREEN','ICE TEA','0.5 L','#40694c','#f6efc2',.49],
 Tuna:['can','ТУНЕЦ','В СОБСТВЕННОМ СОКУ','185 г','#204f69','#ffe4a8',.15],
 MRE:['bag','MRE','FIELD RATION','Menu 04','#96704c','#30251b',.46],
 Iskra:['box','ИСКРА','СУТОЧНЫЙ ПАЁК','Рацион 07','#586043','#ece3b8',.39],
 Crackers:['box','CRACKERS','RYE BISCUITS','180 g','#c7aa72','#493724',.39],
 Emelya:['bag','ЕМЕЛЯ','СУХАРИКИ','90 г','#a63e23','#ffebbb',.35],
 Croutons:['bag','CROUTONS','DARK RYE','100 g','#bc8737','#36261b',.33],
 Noodles:['bag','ЛАПША','ЯИЧНАЯ','120 г','#dbbc68','#8b2f19',.32],
 Sugar:['paper','САХАР','ПЕСОК','1 кг','#e8e2ce','#355d83',.41],
 Salt:['paper','СОЛЬ','ПИЩЕВАЯ','500 г','#c8d2d0','#324957',.345],
 Squash:['can','ИКРА','КАБАЧКОВАЯ','340 г','#c7732d','#311e14',.29],
 Herring:['can','СЕЛЬДЬ','АТЛАНТИЧЕСКАЯ','240 г','#29566a','#efe6cf',.19],
 Peas:['can','ГОРОШЕК','ЗЕЛЁНЫЙ','400 г','#47613c','#fff0b8',.33],
 Humpback:['can','ГОРБУША','НАТУРАЛЬНАЯ','250 г','#974132','#fff1d2',.22],
 Saury:['can','САЙРА','В МАСЛЕ','240 г','#416577','#f4e8c9',.2],
 Sprats:['can','ШПРОТЫ','В МАСЛЕ','160 г','#302e27','#ddbb72',.16],
 'Pâté':['can','ПАШТЕТ','КЛАССИЧЕСКИЙ','150 г','#803f30','#ebd5a5',.15],
 Mayo:['jar','МАЙОНЕЗ','КЛАССИЧЕСКИЙ','450 г','#e0d9b8','#3d5933',.37],
 Tarker:['bottle','TARKER','SPARKLING','0.5 L','#672d23','#f9e3b5',.49],
 Wasser:['bottle','ВОДА','РОДНИКОВАЯ','0.6 L','#39697b','#f2f4e9',.49]
};
function makeProvisions(T,{mesh,block,surface}){
 const models=new Map();
 const steel=new T.MeshStandardMaterial({color:0xaba591,roughness:.36,metalness:.55});
 const dark=new T.MeshStandardMaterial({color:0x4b483d,roughness:.6,metalness:.4});
 const plain=color=>new T.MeshStandardMaterial({color,roughness:.67});
 function cylinder(p,mat,top,bottom,h,y){
  return mesh(p,new T.CylinderGeometry(top,bottom,h,32),mat,0,y,0)
 }
 function ring(p,mat,r,y,t=.005){
  mesh(p,new T.TorusGeometry(r,t,5,32),mat,0,y,0).rotation.x=Math.PI/2
 }
 for(const [name,[kind,title,sub,weight,bg,ink,h]] of Object.entries(provisionSpecs)){
  const p=new T.Group(),round=['can','jar','bottle'].includes(kind);
  const label=surface(bg,false,g=>{
   g.fillStyle=ink;g.textAlign='center';g.strokeStyle=ink;
   g.fillRect(0,12,512,5);g.fillRect(0,302,512,4);
   g.fillRect(0,23,512,2);g.fillRect(0,296,512,2);
   if(round){
    for(let i=0;i<14;i++)g.fillRect(14,50+i*15,80-i%4*10,3);
    for(let x=416;x<488;x+=5)g.fillRect(x,102,x%3+1,110);
    g.translate(256,0);g.scale(.36,1);g.translate(-256,0)
   }
   if(kind==='can'&&['Tuna','Herring','Sprats','Saury','Humpback'].includes(name)){
    g.save();g.translate(256,54);g.fillStyle=ink;
    g.beginPath();g.moveTo(-78,0);g.quadraticCurveTo(-15,-42,66,0);g.quadraticCurveTo(-12,38,-78,0);g.fill();
    g.beginPath();g.moveTo(-62,0);g.lineTo(-108,-19);g.lineTo(-108,19);g.fill();
    g.fillStyle=bg;g.beginPath();g.arc(36,-3,4,0,Math.PI*2);g.fill();g.restore()
   }else{g.font='bold 29px monospace';g.fillText('XPL   /   07',256,66)}
   g.font='900 100px Arial';g.fillText(title,256,166,440);
   g.font='bold 31px Arial';g.fillText(sub,256,214,411);
   g.font='bold 29px monospace';g.fillText(weight,256,274,301);
   g.fillRect(54,259,70,3);g.fillRect(388,259,70,3);
   if(!round){
    const shade=g.createLinearGradient(0,0,512,0);
    for(const [x,c] of [[0,'#0006'],[.1,'#0000'],[.33,'#fff2'],[.68,'#0001'],[.89,'#fff1'],[1,'#0005']])shade.addColorStop(x,c);
    g.fillStyle=shade;g.fillRect(0,0,512,320)
   }
  });
  const base=plain(bg);
  if(round){
   const jar=kind==='jar',bottle=kind==='bottle',r=bottle?.098:jar?.131:h>.4?.095:.146;
   const body=bottle?new T.MeshStandardMaterial({color:name==='Wasser'?0x7dabb6:0x622b18,roughness:.23,metalness:.17}):jar?plain('#efe0b0'):steel;
   const points=bottle?[[0,0],[.083,0],[r,.025],[r,.32],[.091,.366],[.064,.395],[.04,.416],[.04,.47],[0,.47]]:
    [[0,0],[r,0],[r,h-(jar?.08:.01)],[r*(jar?.83:1),h-.01],[0,h-.01]];
   mesh(p,new T.LatheGeometry(points.map(a=>new T.Vector2(...a)),36),body,0,0,0);
   const sleeve=new T.CylinderGeometry(r+.001,r+.001,bottle?.157:jar?.22:h-.035,40,1,true);
   mesh(p,sleeve,label,0,bottle?.223:jar?.16:h/2,0).rotation.y=Math.PI+.08;
   if(bottle||jar){
    const cap=bottle?.046:.126;
    cylinder(p,base,cap,cap,.05,h-.025);
    ring(p,base,cap,h-.043);
    for(let i=0;i<20;i++){
     const a=i*Math.PI/10;
     block(p,base,Math.cos(a)*cap,h-.022,Math.sin(a)*cap,.004,.034,.004,.001)
    }
    if(bottle){
     ring(p,dark,.042,.431,.003);
     ring(p,body,.066,.394,.002);
     for(const y of [.028,.063,.097])ring(p,body,r-.003,y,.003)
    }
    if(bottle)for(const y of [.04,.074,.108,.323,.347])ring(p,body,r-.001,y,.004)
   }else{
    ring(p,steel,r,.009);ring(p,steel,r,h-.006);ring(p,dark,r*.77,h-.009,.002);
    ring(p,steel,r*.66,h-.008,.003);
    for(let i=0;i<3;i++)ring(p,steel,r*(.42+.083*i),h-.008,.0018);
    cylinder(p,steel,.012,.012,.005,h-.004).position.x=-.012;
    const tab=ringTab(p);tab.position.set(.03,h-.004,0);
    if(h>.4)tab.scale.multiplyScalar(.72);
    else for(const y of [.019,h-.019])ring(p,steel,r+.001,y,.002)
   }
  }else if(kind==='bag'){
   // Pressed foil seams and a softly inflated, irregular silhouette.
   const w=.323,segments=16;
   for(const side of [1,-1]){
    const geo=new T.PlaneGeometry(w,h,segments,segments),a=geo.attributes.position;
    for(let i=0;i<a.count;i++){
     const u=a.getX(i)/w+.5,v=a.getY(i)/h+.5;
     const bulge=Math.pow(Math.max(0,Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),.45);
     const wrinkle=.009*Math.sin(29*u+6*v)*Math.cos(14*v)+.006*Math.sin(53*u-9*v);
     a.setXYZ(i,a.getX(i)*(1-.065*Math.sin(Math.PI*v)),a.getY(i),bulge*(.088+wrinkle)+.038*v*side)
    }
    geo.computeVertexNormals();mesh(p,geo,label,0,h/2,0).rotation.y=side===1?0:Math.PI
   }
   for(const y of [.01,h-.01])block(p,base,0,y,.038*y/h,w,.021,.009,.002)
  }else{
   const w=.29,d=kind==='paper'?.186:.147;
   block(p,base,0,h/2,0,w,h,d,.012);
   mesh(p,new T.PlaneGeometry(w-.012,h-.018),label,0,h/2,d/2+.001);
   block(p,base,0,h-.008,0,w+.006,.016,d+.004,.004);
   block(p,plain(ink),0,h+.001,0,w*.88,.002,.006,.0005);
   if(h>.42){
    const cap=cylinder(p,plain(ink),.031,.033,.024,h+.013);
    cap.position.x=.083;cap.position.z=.029;
    block(p,base,0,h+.009,-.038,w*.92,.012,.014)
   }
  }
  p.userData.height=h;models.set(name,p)
 }
 return models;
 function ringTab(p){
  const tab=mesh(p,new T.TorusGeometry(.025,.005,5,16),steel,0,0,0);
  tab.rotation.x=-Math.PI/2;tab.scale.x=1.6;return tab
 }
}
// Reserve one facing per type before allocating duplicate items.
function provisionLayout(quantities){
 const slots=[],names=Object.keys(provisionSpecs);
 for(let copy=0;slots.length<32;copy++){
  const before=slots.length;
  for(const name of names){
   const qty=(quantities[name]||0)+(name==='Wasser'?(quantities.Water||0):0);
   if(qty>copy&&slots.length<32)slots.push(name)
  }
  if(before===slots.length)break
 }
 return slots.sort((a,b)=>names.indexOf(a)-names.indexOf(b))
}
