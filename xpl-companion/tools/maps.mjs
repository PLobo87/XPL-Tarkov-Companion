// Rebuild with Node 20+ from the project folder: node tools/maps.mjs
import {writeFile,mkdir,readFile} from 'node:fs/promises';
const out = new URL('../dist/maps/', import.meta.url);
await mkdir(out, {recursive:true});
const base = 'https://raw.githubusercontent.com/the-hideout/';
const graphic = base+'tarkov-dev-svg-maps/5a8b6115d1c0cf56f2ebaac1a96fa5ae3074d178/';
const config = base+'tarkov-dev/9e6cf1c898b368e429c47b4831fb8a8272ae194e/src/data/maps.json';
async function get(url) {
  const r=await fetch(url, {signal:AbortSignal.timeout(30000)});
  if(!r.ok) throw new Error('Map download failed '+r.status);
  return r.text();
}
const [all,md,lang,td,license]=await Promise.all([get(config).then(JSON.parse),...['maps','maps_en','tasks'].map(async key=>JSON.parse(await get('https://json.tarkov.dev/regular/'+key)).data),get(graphic+'LICENSE.md')]);
const notes={
  'Bridge V-Ex':'Fahrzeugausgang. Fahrzeug und Rubel erforderlich.',
  'Road to North V-Ex':'Fahrzeugausgang. Fahrzeug und Rubel erforderlich.',
  'Friendship Bridge (Co-Op)':'Gemeinsam mit einem Spieler der anderen Fraktion.',
  "Smugglers' Path (Co-op)":'Gemeinsam mit einem Spieler der anderen Fraktion.',
  'Railway Bridge to Tarkov':'Geheimer Ausgang. Spezielle Karte erforderlich.',
  'Mountain Bunker':'Geheimer Ausgang. Spezielle Karte erforderlich.',
  'ZB-014':'Optional. Schlüssel erforderlich.',
  'ZB-016':'Optional. Verfügbarkeit in der Runde prüfen.',
  'Pier Boat':'Optional. Verfügbarkeit in der Runde prüfen.',
  "Climber's Trail":'Spezielle Ausrüstung erforderlich.',
  'Power Line Passage (Flare)':'Zusätzliche Bedingung. Im Spiel prüfen.'
};
// The raw database also contains historical exits. Keep only supported routes.
const omit=new Set(['Rock Passage','CCP Temporary','Svetliy Dead End','Ruined House Fence','Cliff Descent']);
const names={'Scav Town':'Scav Village','Crash Site':'Flugzeugwrack','Sawmill':'Sägewerk','Old Sawmill':'Altes Sägewerk','Cultist Village':'Versunkenes Dorf','Gas Station':'Tankstelle','Power Station':'Kraftwerk','Weather Station':'Wetterstation','Radio Tower':'Funkmast','Swamp':'Sumpf','Village':'Dorf','Tank Bridge':'Brücke','Ponds':'Teiche','Cabins':'Hütten','Cottages':'Villen','Construction':'Baustelle','Crane':'Kran','Scav Farm':'Scav-Farm','Bus Stop':'Bushaltestelle'};
const aliases={'Scav Town':'Scav Town · Dorf an der Fahrzeugbrücke','Crash Site':'Crash Site · Plane','Sawmill':'Sawmill','Old Sawmill':'Old Sawmill','Cultist Village':'Cultist Village · Sunken Village','Gas Station':'Gas Station','Power Station':'Power Station','Weather Station':'Weather Station','Radio Tower':'Radio Tower','Swamp':'Swamp','Village':'Village','Scav Farm':'Scav Farm'};
const maps=[];
for (const name of ['Woods','Shoreline']) {
  const id=name.toLowerCase();
  const mapCfg=all.find(m=>m.normalizedName===id).maps.find(m=>m.projection==='interactive');
  const data=Object.values(md.maps).find(m=>m.normalizedName===id);
  let svg=await get(graphic+name+'.svg');
  if(!svg.startsWith('<svg ')||/<(?:script|foreignObject|image|iframe)\b|\bon\w+\s*=|(?:href|src)\s*=\s*["'](?!#)|@import|url\(\s*[^#]/i.test(svg)) throw Error('Unsupported SVG');
  const [,w,h]=svg.match(/viewBox="0 0 ([.\d]+) ([.\d]+)"/);
  const width=Number(w),height=Number(h);
  // The RUAF Gate extraction zone extends just south of the original SVG crop.
  const canvasHeight=height+(id==='woods'?20:0);
  svg=svg.replace('viewBox="0 0 '+w+' '+h+'"','viewBox="0 0 '+w+' '+canvasHeight+'"');
  const [[left,top],[right,bottom]]=mapCfg.svgBounds||mapCfg.bounds;
  if(mapCfg.coordinateRotation!==180||Math.abs(width/height-(right-left)/(top-bottom))>.005) throw Error('Unexpected map projection');
  const markers=[];
  function add(name,x,z,type,side='Beide',note=''){
    const X=+((left-x)/(left-right)*width).toFixed(2),Y=+((z-top)/(bottom-top)*height).toFixed(2);
    if(!(X>=0&&X<=width&&Y>=0&&Y<=canvasHeight))throw Error('Bounds '+name);
    const prev=markers.find(m=>m.name===name);
    if(prev){
      if(prev.side===side||Math.hypot(prev.x-X,prev.y-Y)>5)throw Error('Check duplicate '+name);
      prev.side='Beide';return;
    }
    markers.push({name,x:X,y:Y,type,side,...(note?{note}:{})});
  }
  for(const e of data.extracts){
    const n=lang[e.name];
    if(!n)throw Error('Unknown exit name');
    if(omit.has(n))continue;
    add(n,e.position.x,e.position.z,'exit', {pmc:'PMC',scav:'Scav',shared:'Beide'}[e.faction],notes[n]);
  }
  for (const l of mapCfg.labels) {
    if(['West Wing','East Wing','Admin',"Jaeger's Camp",'Lumber','Cabins','Sniper Rock','Shack','Bunker'].includes(l.text))continue;
    // Text anchors are often offset to leave the illustration unobstructed.
    // These points are centered directly on the corresponding original SVG feature.
    const anchors={'Crash Site':[945,924], 'Gas Station':[692,803], 'Power Station':[707,590], 'Pier':[843,942]};
    const target=anchors[l.text];
    const pos=target?[left-target[0]*(left-right)/width,top+target[1]*(bottom-top)/height]:l.position;
    add(names[l.text]||l.text, ...pos,'poi','Beide',aliases[l.text]);
  }
  if(id==='woods'){
    const intro=td.tasks['5d2495a886f77425cd51e403'].objectives.find(o=>o.type==='findQuestItem').possibleLocations.find(loc=>loc.map===data.id).positions[0];
    add('Jägerstand',intro.x,intro.z,'quest','PMC',"Introduction · Jaeger's Camp. Hier liegt Jägers Nachricht.");
    const fuel=td.tasks['5c10f94386f774227172c572'].objectives.filter(o=>o.type==='mark');
    if(fuel.length!==3)throw Error('Check tasks');
    for(const [i,obj] of fuel.entries()){
      const pos=obj.zones.find(z=>z.map===data.id).position;
      add('Treibstofflager '+(i+1),pos.x,pos.z,'quest','PMC','Small Things, Big Help · Ein MS2000-Marker pro Lager.');
    }
  }
  if(name==='Shoreline') svg=svg.replace('</style>','    #Underground_Level, #Second_Floor, #Third_Floor {display:none}\n  </style>');
  await writeFile(new URL(name+'.svg',out),svg);
  maps.push({id,name,src:'/maps/'+name+'.svg',width,height:canvasHeight,source:'https://github.com/the-hideout/tarkov-dev-svg-maps',author:mapCfg.author+' · tarkov.dev',license:'CC BY-NC-SA 4.0',markers});
}
await writeFile(new URL('license.txt',out),license);
const priorIndex=JSON.parse(await readFile(new URL('index.json',out),'utf8').catch(()=>'[]'));maps.push(...priorIndex.filter(m=>m.id==='interchange'&&!maps.some(x=>x.id===m.id)));
await writeFile(new URL('index.json',out),JSON.stringify(maps,null,2)+'\n');
console.log(maps.map(m=>[m.name,m.width,m.height,m.markers.length]));

