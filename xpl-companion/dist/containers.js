'use strict';
// Original storage miniatures. The demo supplies quantities, never real stash records.
const specialtyCases={
 'Munitionskiste':['AMMO','#586044','#e1c47b',.43,.30,.264],
 'Waffenkoffer':['WEAPONS','#363f42','#c2cdbe',.79,.179,.31],
 'Magazinkoffer':['MAGAZINES','#725839','#e6cb99',.498,.266,.342],
 'Großkoffer':['T H I C C','#bcc0b7','#2d3838',.673,.375,.385],
 'Großer Langkoffer':['T H I C C  /  L','#3f4741','#e6dbba',.815,.228,.31],
 'Spezialkoffer':['SPECIAL','#596146','#efe2a0',.46,.315,.302],
 'Injektortasche':['MED  /  S','#674934','#f0c88b',.32,.224,.144,true],
 'Schlüsseletui':['KEYS','#383d3a','#dcc291',.286,.177,.104,true]
};
const xplCases=[
 ['Holodilnick','KÜHLTASCHE','#667541','#bdbd8c',true],
 ['Medicine case','MEDICAL','#bc4b32','#f2e7ca',false],
 ['Junk box','SALVAGE','#515e57','#c1ad77',false],
 ['Item case','STORAGE','#818987','#313d44',false],
 ['Dokumententasche','DOCS','#76482d','#dbad70',true],
 ['Geldkoffer','CASH','#333d42','#94abb6',false],
 ['Transportbox','CARGO','#505946','#c8bc92',false],
 ['Langkoffer','LONG','#2b383c','#829093',false],
 ['Sortierbox','PARTS','#7b6849','#ebc076',false],
 ...Object.entries(specialtyCases).map(([k,[title,base,trim,w,h,d,soft]])=>[k,title,base,trim,!!soft])
];
// Case types remain distinct from tracked contents. No automatic inventory assignments.
const caseSamples={
 Munitionskiste:[['Paket A',30],['Paket B',18],['Lose',7]],
 Waffenkoffer:[['Fach A',1],['Zubehör',3]],
 Magazinkoffer:[['Gruppe A',3],['Gruppe B',2]],
 Spezialkoffer:[['Fach A',2],['Fach B',1]],
 'Großer Langkoffer':[['Fach A',1],['Fach B',1],['Zubehör',4]]
};
function binContents(key,rows,testing,category){
 const isCase=t=>xplCases.some(a=>a[0]===shelfName(t.name));
 const own=rows.filter(t=>shelfName(String(t.side||''))===key&&!isCase(t));
 const total=rows.filter(t=>shelfName(t.name)===key).reduce((n,t)=>n+t.qty,0);
 const neutral=Object.hasOwn(caseSamples,key);
 if(own.length){
  const list=neutral?[{name:'Erfasste Einheiten',qty:own.reduce((n,t)=>n+t.qty,0),verified:own.every(t=>t.verified),symbol:true}]:own;
  return {list,total,source:total>1?'Gemeinsam erfasst · keine Zuordnung zur einzelnen Kiste':'Aus diesem Bereich erfasst'}
 }
 if(testing&&neutral)return {list:caseSamples[key].map(([name,qty])=>({name,qty,symbol:true,verified:true})),total,source:'Testlager · Beispielbelegung'};
 if(testing&&['Medicine case','Holodilnick','Junk box'].includes(key)){
  const list=rows.filter(t=>!isCase(t)&&category(t)===shelfGroup(key));
  if(list.length)return {list,total,source:'Testlager · Beispielbelegung'}
 }
 return {list:[],total,source:total?'Inhalt unbekannt · noch nicht separat erfasst':'Modellvorschau · kein Bestand erfasst'}
}
function makeContainers(T,models,{block,patch,surface,metal,coal,web}){
 for(const [name,title,base,accent,soft] of xplCases){
  const g=new T.Group(),shell=surface(base,soft),trim=surface(accent,soft);
  const [w,h,d]=specialtyCases[name]?.slice(3,6)??{
   'Langkoffer':[.78,.185,.235],Dokumententasche:[.42,.27,.12],Geldkoffer:[.47,.254,.16],
   Holodilnick:[.51,.415,.375],'Junk box':[.59,.396,.397],'Medicine case':[.52,.309,.32],
   Sortierbox:[.49,.222,.33],Transportbox:[.58,.42,.394],'Item case':[.55,.345,.33]
  }[name];
  const b=(m,x,y,z,a,c,e,r=.005)=>block(g,m,x,y,z,a,c,e,r);
  b(shell,0,h*.45,0,w,h*.88,d,soft?.043:.022);
  b(coal,0,h*.78,0,w+.006,.022,d+.009);
  b(shell,0,h*.91,0,w+.009,h*.20,d+.008,.014);
  for(const s of [-1,1]){
   const x=s*w*.349;
   b(soft?web:coal,x,h*.49,d/2,.045,h*.91,.022);
   b(soft?web:metal,x,h*.76,d/2+.011,.049,.067,.017);
   b(coal,x,h*.77,d/2+.023,.026,.015,.007,.002);
   b(soft?web:metal,s*.081,h+.024,0,.022,.054,.028);
   if(!soft)for(const z of [-1,1])for(const y of [.04,h-.035])b(coal,s*(w/2-.022),y,z*(d/2-.019),.058,.061,.055,.009);
   if(soft)b(trim,x,h+.005,0,.045,.013,d-.02);
   else for(let j=0;j<4;j++)b(shell,s*w*.493,h*.39,(j-1.5)*.064,.023,h*.55,.017)
  }
  b(coal,0,h+.053,0,.19,.031,.038,.009);
  if(specialtyCases[name]){
   if(!soft){
    const long=w>.6;
    for(const s of [-1,1]){
     b(metal,s*w*.345,h*.66,d*.5+.022,.014,.017,.007);
     b(coal,s*w*.5,h*.77,0,.013,.021,d+.014);
     for(const i of [-1,1]){
      b(shell,s*w*.477,h*.41,i*d*.34,.036,h*.65,.024);
      b(metal,s*w*.455,h*.905,i*d*.5,.014,.014,.009)
     }
     if(long)for(let j=0;j<3;j++)b(coal,s*w*(.235+j*.079),h+.009,0,.023,.013,d*.84);
     else b(shell,s*w*.34,h+.012,0,.065,.016,d*.96)
    }
    b(coal,0,h*.163,d/2+.009,w*.53,.008,.009);
    if(name==='Munitionskiste'){
     for(const s of [-1,1])b(shell,0,h*.48,s*d*.506,w*.59,h*.51,.012,.008);
     b(metal,0,h*.89,d*.54,.1,.041,.018);
     b(coal,0,h*.89,d*.58,.043,.015,.008)
    }
    if(name==='Magazinkoffer'||name==='Spezialkoffer'){
     for(const s of [-1,1])b(web,s*w*.35,h+.019,0,.049,.008,d+.012)
    }
   }else{
    for(let i=0;i<8;i++)b(metal,w*(i-3.5)*.11,h*.784,d*.55,.014,.009,.009);
    b(metal,w*.438,h*.701,d*.625,.014,.051,.011).rotation.z=-.42
   }
  }
  const label=surface(accent,soft,c=>{
   c.fillStyle=base;c.fillRect(15,15,482,290);c.fillStyle=accent;c.textAlign='center';
   c.font='900 91px Arial';c.fillText(title,256,145,436);
   c.font='bold 39px monospace';c.fillText('№ '+String(xplCases.findIndex(a=>a[0]===name)+1).padStart(3,'0'),136,246);
   for(let i=0;i<39;i++)c.fillRect(255+i*5,195,(i*7%3)+1,58);
   c.globalAlpha=.22;c.fillStyle=base;
   for(let i=0;i<65;i++)c.fillRect((i*179)%480,(i*107)%300,4+i%22,2+i%4)
  });
  patch(g,label,0,h*.44,d/2+(name==='Munitionskiste'?.009:.002),w*.5,h*.47);
  g.userData.dimensions=[w,h,d];
  if(name==='Medicine case'){b(trim,0,h+.011,.093,.132,.007,.037,.002);b(trim,0,h+.012,.093,.037,.007,.132,.002)}
  if(name==='Holodilnick'){
   b(trim,0,h*.18,d/2+.005,w*.92,.025,.012);
   for(const s of [-1,1]){
    b(shell,s*(w/2+.013),h*.36,0,.048,h*.53,d*.76,.019);
    b(web,s*(w/2+.016),h*.61,0,.056,.017,d*.73);
    b(web,s*w*.345,h+.033,0,.027,.077,.034)
   }
   for(const z of [-1,1])b(web,0,h+.062,z*.015,.378,.02,.025,.009)
  }else if(name==='Medicine case'){
   for(const s of [-1,1]){
    b(trim,s*w*.51,h*.43,0,.01,.115,.038);
    b(trim,s*w*.512,h*.43,0,.01,.038,.115);
    b(metal,s*w*.346,h*.66,d/2+.019,.061,.035,.02)
   }
   b(trim,0,h*.145,d/2+.007,w*.89,.016,.009)
  }else if(name==='Junk box'||name==='Transportbox'){
   for(const s of [-1,1]){
    b(metal,s*w*.504,h*.68,0,.024,.062,.197);
    b(coal,s*w*.528,h*.678,0,.029,.03,.127);
    for(const z of [-1,1])b(coal,s*(w/2-.022),h*.42,z*(d/2-.009),.044,h*.65,.033)
   }
   for(let j=-2;j<=2;j++)b(name==='Junk box'?shell:web,j*w*.174,h+.008,0,.035,.019,d*.84);
   if(name==='Transportbox')for(const s of [-1,1])b(trim,0,h*.26,s*d*.511,w*.98,.032,.014)
  }else if(name==='Sortierbox'){
   for(let i=-2;i<=2;i++)for(let j of [-1,1])b(i%2?web:trim,i*.088,h+.007,j*.071,.081,.013,.126);
  }else if(name==='Dokumententasche'){
   b(web,0,h*.8,d*.55,w*.94,.061,.014,.006);
   b(trim,.111,h*.793,d*.64,.034,.027,.012);
  }else if(name==='Geldkoffer'){
   for(const y of [.021,h-.025])b(metal,0,y,d/2+.002,w,.014,.012);
   for(const x of [-.117,.117])b(metal,x,h+.013,0,.038,.029,.038);
  }else{
   for(const s of [-1,1])for(let n=0;n<3;n++)b(shell,s*w*(.29+n*.075),h+.009,0,.026,.018,d*.86);
   if(name==='Langkoffer')for(const s of [-1,1])b(metal,s*w*.18,h*.79,d*.55,.039,.043,.018)
  }
  // Pivot around the back seam. The recessed liner stays in the lower shell.
  if(!soft){
   const lid=new T.Group();lid.name='lid';lid.position.set(0,h*.79,-d*.5);
   for(const part of [...g.children])if(part.position.y>h*.805){
    part.position.sub(lid.position);lid.add(part)
   }
   g.add(lid);
   b(coal,0,h*.895,0,w*.925,.009,d*.89,.003);
   for(let i=-1;i<=1;i++)b(web,i*w*.219,h*.914,0,.012,.008,d*.86,.002);
   for(const s of [-1,1])b(metal,s*w*.31,h*.79,-d*.508,.08,.019,.016)
  }
  g.userData.container=true;g.userData.height=h+.07;models.set(name,g)
 }
}
