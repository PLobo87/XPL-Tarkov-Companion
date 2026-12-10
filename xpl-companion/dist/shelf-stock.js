'use strict';
const rackArticles=[
 ['Salewa',1,'trauma','#a33228'],['IFAK',1,'bag','#656649'],['ALU',1,'fold','#a4713c'],['CALOK-B',1,'wrap','#6c7750'],['Vaseline',1,'tin','#214c71'],['Golden Star',1,'tin','#b73723'],['Ibuprofen',1,'bottle','#a66128'],['Morphine',1,'tube','#548e8a'],
 ['Apollo',2,'packet','#98452f'],['Ortodont',2,'paste','#256b85'],['Toothpaste',2,'paste','#a44a3a'],['Chainlet',2,'chain','#c49850'],['MScissors',2,'shears','#374248'],['Awl',2,'awl','#895134'],['Hunting matches',2,'packet','#687448'],['KEK',2,'roll','#66584d'],['Duct tape',2,'tape','#3c6389'],['Insulating tape',2,'tape','#253842'],['Bolts',2,'hardware','#828780'],['Screws',2,'hardware','#8e7861'],['Wires',2,'coil','#a14e38'],['Powerbank',2,'power','#414846'],['Capacitors',2,'capacitor','#276278'],['Pliers',2,'pliers','#ad3a28'],['Screwdriver',2,'driver','#c49236'],['D battery',2,'cell','#444e44'],['Soap',2,'soap','#d09280'],['Scav backpack',3,'pack','#60694a'],
 ['Analgin',1,'foil','#d7dde0'],['Esmarch',1,'roll','#90372c'],['Grizzly',1,'bag','#c2852c'],['AFAK',1,'bag','#595742'],['Car medkit',1,'bag','#ad4034'],['OScope',1,'box','#384746'],['Splint',1,'roll','#ddd3c1'],['SJ6',1,'tube','#44879d'],['Propital',1,'tube','#e3b835'],
 ['Ripstop',2,'roll','#777862'],['WD-40',2,'spray','#355991'],['Hose',2,'coil','#718785'],['Car battery',2,'battery','#293435'],['AA',2,'cell','#bd712f'],['Nuts',2,'box','#9f8961'],['Matches',2,'box','#9e4832'],['CPU',2,'chip','#366d5b'],['Relay',2,'box','#405261'],['Bulb',2,'bulb','#c4b491'],['Crickent',2,'box','#958554'],
 ['Berkut',3,'pack','#786e52'],['Mechanism',3,'pack','#394d49'],['LK 3F',3,'pack','#50483e'],['Takedown',3,'pack','#596852']
];
const shelfAliases=new Map(Object.entries({
 'ammo case':'Munitionskiste','ammo box':'Munitionskiste','ammobox':'Munitionskiste','ammunition case':'Munitionskiste','munitionsbox':'Munitionskiste','munitionskiste':'Munitionskiste',
 'weapon case':'Waffenkoffer','weapons case':'Waffenkoffer','weapon box':'Waffenkoffer','waffenkiste':'Waffenkoffer','waffenkoffer':'Waffenkoffer','magazine case':'Magazinkoffer','mag case':'Magazinkoffer','magazinbox':'Magazinkoffer','magazinkoffer':'Magazinkoffer','magbox':'Magazinkoffer','magazines case':'Magazinkoffer',
 't h i c c item case':'Großkoffer','thicc item case':'Großkoffer','thicc items case':'Großkoffer','thicc weapon case':'Großer Langkoffer','thicc weapons case':'Großer Langkoffer','grenade case':'Spezialkoffer','injector case':'Injektortasche','injectors case':'Injektortasche','keytool':'Schlüsseletui','key tool':'Schlüsseletui',
 'salewa first aid kit':'Salewa','ifak':'IFAK','alu splint':'ALU','calok':'CALOK-B','goldstar':'Golden Star','golden star balm':'Golden Star','vaseline':'Vaseline','ibuprofen':'Ibuprofen','morphine':'Morphine','medical scissors':'MScissors','scav bp':'Scav backpack','scavbp':'Scav backpack','ducttape':'Duct tape','tape':'Insulating tape','d batt':'D battery','capacitor':'Capacitors','caps':'Capacitors','kektape':'KEK','screwnut':'Nuts',
 'cond milk':'Condensed milk','condmilk':'Condensed milk','tushonka':'Beef stew','maxenergy':'Max Energy','hotrod':'Hot Rod','apple juice':'Apple juice','ananas':'Pineapple juice','greenice':'Green tea','milk':'Milk','medicine case':'Medicine case','medcase':'Medicine case','meds case':'Medicine case','medizinkoffer':'Medicine case','medizinkiste':'Medicine case',
 'mr holodilnick thermal bag':'Holodilnick','holodilnick':'Holodilnick','kühltasche':'Holodilnick','holodilnick thermal bag':'Holodilnick',
 'lucky scav junk box':'Junk box','junkbox':'Junk box','scav junkbox':'Junk box','junk box':'Junk box','materialkiste':'Junk box',
 'items case':'Item case','item case':'Item case','icase':'Item case','documents case':'Dokumententasche','docs':'Dokumententasche','money case':'Geldkoffer','moneycase':'Geldkoffer','sorting table box':'Sortierbox','canned tuna':'Tuna','thunfisch':'Tuna','water':'Wasser'
}));
function shelfName(name){return shelfAliases.get(name.toLowerCase().replace(/[.]/g,'').trim().replace(/\s+/g,' '))||name}
function shelfGroup(name){
 const key=shelfName(name);
 if(key==='Holodilnick'||Object.hasOwn(provisionSpecs,key))return 0;
 if(['Medicine case','Injektortasche','AI-2','CMS','Bandage'].includes(key))return 1;
 return rackArticles.find(a=>a[0]===key)?.[1]??(xplCases.some(a=>a[0]===key)?2:null)
}
function rackPlan(quantities,rack,limit){
 const names=['CMS','AI-2','Bandage',...rackArticles.map(a=>a[0])].filter(n=>shelfGroup(n)===rack&&quantities[n]>0);
 const result=[];
 for(let n=0;result.length<limit;n++){
  const before=result.length;
  for(const name of names)if(quantities[name]>n&&result.length<limit)result.push(name);
  if(before===result.length)break
 }
 return result.sort((a,b)=>names.indexOf(a)-names.indexOf(b))
}
function makeShelfStock(T,models,{block,patch,surface,metal,coal,web,mesh,stamp}){
 const pale=surface('#e6dcc0'),red=surface('#a73929'),rubber=surface('#252d2d'),colors=new Map();
 for(const [name,rack,kind,color] of rackArticles){
  const g=new T.Group(),soft=['pack','bag','trauma'].includes(kind);
  if(!colors.has(color))colors.set(color,surface(color,soft));
  const body=colors.get(color),b=(...args)=>block(g,...args),cyl=(m,r,h,x,y,z)=>mesh(g,new T.CylinderGeometry(r,r,h,24),m,x,y,z);
  const label=stamp(name.toUpperCase(),['','MED','WORKSHOP','FIELD'][rack],color,'#f2e7cb',soft);
  const tor=(mat,r,t,x,y,z)=>mesh(g,new T.TorusGeometry(r,t,8,28),mat,x,y,z);
  if(kind==='trauma'){
   b(body,0,.20,0,.265,.4,.169,.04);
   for(const s of [-1,1]){
    b(coal,s*.112,.195,.078,.013,.35,.017);b(web,s*.066,.422,0,.022,.071,.032);
    for(let i=0;i<5;i++)b(pale,s*.108,.09+i*.049,.091,.012,.014,.006,.001)
   }
   b(web,0,.452,0,.156,.025,.032);
   b(body,0,.159,.095,.21,.23,.062,.025);
   b(pale,0,.159,.129,.112,.033,.007);b(pale,0,.159,.129,.033,.112,.008);
   patch(g,label,0,.324,.087,.197,.073)
  }else if(kind==='tin'||kind==='bottle'){
   const tall=kind==='bottle',r=tall?.099:.134,h=tall?.273:.086;
   cyl(body,r,h,0,h/2,0);cyl(tall?pale:metal,r+.004,.026,0,h,0);
   cyl(body,r,.009,0,h+.016,0);
   if(tall){
    mesh(g,new T.CylinderGeometry(r+.002,r+.002,.151,40,1,true),label,0,.136,0).rotation.y=Math.PI;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;b(pale,.102*Math.cos(a),h,.102*Math.sin(a),.008,.026,.008)}
   }else{
    mesh(g,new T.CircleGeometry(r*.94,40),label,0,h+.021,0).rotation.x=-Math.PI/2;
    tor(metal,r*.96,.004,0,h+.021,0).rotation.x=Math.PI/2
   }
  }else if(kind==='paste'){
   mesh(g,new T.CylinderGeometry(.07,.036,.276,32),pale,0,.181,0).scale.z=.54;
   cyl(body,.038,.06,0,.033,0);b(metal,0,.321,0,.155,.018,.02);
   patch(g,label,0,.191,.037,.103,.119)
  }else if(kind==='tape'){
   const r=.117;
   for(let j=0;j<2;j++)mesh(g,new T.CylinderGeometry(j?.065:r,j?.065:r,.111,36,1,true),j?pale:body,0,.056,0).rotation.x=j?Math.PI:0;
   for(const y of [.002,.112])mesh(g,new T.RingGeometry(.065,r,36),body,0,y,0).rotation.x=y>.1?-Math.PI/2:Math.PI/2;
   tor(pale,.067,.004,0,.111,0).rotation.x=Math.PI/2;
   b(body,.108,.056,.073,.018,.11,.13).rotation.y=-.3
  }else if(kind==='chain'){
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,m=tor(body,.024,.005,.121*Math.cos(a),.023,.151*Math.sin(a));
    m.rotation.order='YXZ';m.rotation.y=-a;m.rotation.x=i%2?.65:1.55;m.scale.x=.75
   }
  }else if(kind==='shears'||kind==='pliers'){
   for(const s of [-1,1]){
    const cut=kind==='shears';
    if(cut)tor(body,.049,.014,s*.056,.071,0).scale.y=1.16;
    else b(body,s*.052,.097,0,.038,.188,.046,.017).rotation.z=s*.28;
    b(metal,s*.018,.191,s*.009,.022,.152,.013).rotation.z=s*.36;
    b(metal,s*.024,.29,s*.008,.028,cut?.145:.084,.014).rotation.z=-s*.18
   }
   cyl(coal,.018,.04,0,.208,0).rotation.x=Math.PI/2
  }else if(kind==='awl'||kind==='driver'){
   cyl(body,.044,.16,0,.083,0);cyl(coal,.047,.03,0,.159,0);
   mesh(g,new T.CylinderGeometry(kind==='awl'?.002:.012,.015,.19,16),metal,0,.263,0);
   for(let i=0;i<3;i++)cyl(metal,.045,.006,0,.036+.024*i,0)
  }else if(kind==='hardware'||kind==='capacitor'){
   for(let i=0;i<3;i++){
    const x=(i-1)*.081,y=.041,z=i===1?.036:0;
    if(kind==='capacitor'){cyl(body,.036,.105,x,.093,z);cyl(metal,.033,.007,x,.146,z);for(const s of [-1,1])cyl(metal,.003,.042,x+s*.012,.021,z)}
    else{
     const obj=new T.Group();g.add(obj);obj.position.set(x,y,z);obj.rotation.y=.18*(i-1);
     mesh(obj,new T.CylinderGeometry(.036,.036,.031,6),metal,0,0,.083).rotation.x=Math.PI/2;
     mesh(obj,new T.CylinderGeometry(.016,.016,.18,12),metal,0,0,-.015).rotation.x=Math.PI/2;
     for(let j=0;j<6;j++)mesh(obj,new T.TorusGeometry(.016,.003,5,12),body,0,0,-.092+j*.012)
    }
   }
  }else if(['packet','fold','wrap','power','soap'].includes(kind)){
   const flat=['soap','power'].includes(kind),h=flat?.085:.232,w=flat?.25:.164,d=flat?.156:.076;
   b(body,0,h/2,0,w,h,d,flat?.023:.007);
   if(flat){b(pale,0,h*.5,d/2,.082,.022,.008);if(kind==='power')for(let i=0;i<4;i++)b(metal,.056+.013*i,h*.5,d/2,.006,.007,.008)}
   else{b(pale,0,h*.78,0,w+.003,.011,d+.004);patch(g,label,0,h*.43,d/2+.002,w*.91,h*.55)}
  }else if(soft){
   const pack=kind==='pack',w=pack?.39:.43,h=pack?.43:.31;
   b(body,0,h/2,0,w,h,.235,.055);b(coal,0,h*.53,.116,w*.91,h*.72,.051,.022);
   b(body,0,h*.42,.16,w*.88,h*.59,.101,.034);
   b(web,0,h+.022,0,.128,.021,.036);
   for(const s of [-1,1]){
    b(web,s*.06,h,0,.02,.062,.032);
    b(web,s*w*.33,h*.48,.211,.024,h*.64,.016);
    b(coal,s*w*.33,h*.48,.223,.043,.041,.018);
    if(pack){b(body,s*.209,h*.34,0,.077,.213,.162,.024);b(web,s*.21,h*.39,0,.083,.035,.167)}
   }
   if(pack){
    b(body,0,.36,.133,.374,.12,.133,.026);
    const count=name==='Mechanism'?4:name==='Berkut'?2:3;
    for(let i=0;i<count;i++)b(web,0,.084+i*.035,.213,.21,.019,.012)
   }else{b(pale,0,.134,.213,.119,.036,.009);b(pale,0,.134,.214,.036,.119,.009)}
   patch(g,label,0,pack?.36:.261,pack?.201:.12,.21,.073)
  }else if(['spray','tube','cell'].includes(kind)){
   const r=kind==='spray'?.082:.045,h=kind==='spray'?.32:.257;
   cyl(body,r,h,0,h/2,0);cyl(metal,r+.002,.012,0,.007,0);cyl(metal,r+.002,.016,0,h,0);
   cyl(kind==='spray'?red:kind==='cell'?metal:pale,r*(kind==='cell'?.42:.91),.046,0,h+.029,0);
   mesh(g,new T.CylinderGeometry(r+.001,r+.001,.137,32,1,true),label,0,h*.54,0).rotation.y=Math.PI
  }else if(kind==='roll'||kind==='coil'){
   const size=kind==='coil'?.155:.115;
   for(let i=0;i<5;i++)mesh(g,new T.TorusGeometry(size,.024,8,36),body,0,.025+i*.046,0).rotation.x=Math.PI/2;
   for(const s of [-1,1])b(web,s*size,.117,0,.065,.235,.046);
   patch(g,label,0,.113,size+.025,.15,.089)
  }else if(kind==='foil'){
   b(metal,0,.14,0,.196,.275,.018);
   for(const x of [-.045,.045])for(let i=0;i<5;i++)mesh(g,new T.SphereGeometry(.02,12,8),pale,x,.04+i*.049,.013).scale.x=1.36
  }else if(kind==='chip'){
   b(body,0,.111,0,.212,.211,.022);b(metal,0,.115,.016,.136,.134,.012);
   for(let i=0;i<10;i++)b(pale,-.09+i*.02,.021,.012,.009,.025,.004,.001)
  }else if(kind==='bulb'){
   cyl(metal,.054,.111,0,.056,0);mesh(g,new T.SphereGeometry(.102,24,16),pale,0,.191,0).scale.y=1.16
  }else{
   const battery=kind==='battery',w=battery?.48:.31,h=battery?.28:.187,d=battery?.287:.165;
   b(body,0,h/2,0,w,h,d,.012);b(battery?rubber:body,0,h,0,w+.01,.034,d+.01);
   if(battery){for(const s of [-1,1])cyl(s===1?red:metal,.024,.044,s*.17,h+.035,.064);b(rubber,0,h+.055,0,.211,.024,.035);for(const s of [-1,1])b(rubber,.097*s,h+.03,0,.021,.053,.035)}
   patch(g,label,0,h*.48,d/2+.002,w*.84,h*.72)
  }
  g.userData.height=new T.Box3().setFromObject(g).max.y;g.userData.container=true;models.set(name,g)
 }
}
function packing(name,qty){
 const k=shelfName(name);
 if(xplCases.some(a=>a[0]===k))return "Behälter";
 const form=provisionSpecs[k]?.[0];
 if(form==="can")return qty>1?"Stapel · Dosen":"Dose";
 if(form==="bottle"||form==="jar")return form==="jar"?"Glas":"Flasche";
 if(form||["CMS","AI-2","Bandage","Grizzly","AFAK","Car medkit"].includes(k))return "Verpackt";
 return qty>1?"Lose · mehrere":"Lose"
}
