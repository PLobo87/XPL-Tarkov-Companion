'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('./dist/three.min.js');
const stub=new Proxy({createLinearGradient:()=>({addColorStop(){}}),getImageData:()=>({data:[]})},{get:(obj,key)=>obj[key]||(()=>{})});
const ctx={document:{createElement:()=>({getContext:()=>stub})}};
for(const name of ['profiles','onboard','containers','provisions','shelf-stock','medical'])vm.runInNewContext(fs.readFileSync(__dirname+'/dist/'+name+'.js','utf8'),ctx);
const calc=code=>vm.runInNewContext(code,ctx);
const stock=ctx.spaceScenarios();
assert.equal(stock.length,9);assert.equal(new Set(stock.map(x=>x.label)).size,9);
for(const mode of ['PvP','PvE','Season']){
 const samples=stock.filter(x=>x.label.startsWith(mode));
 assert.deepEqual(Array.from(samples,x=>Math.sign(x.capacity-x.used)),[1,1,-1]);
 assert.equal(samples[1].capacity-samples[1].used,2);
}
ctx.setupSeason('season-9');assert.equal(calc('Object.keys(modeNames).length'),3);
ctx.setupSeason('bad');assert.equal(calc('activeSeason'),null);
assert.equal(ctx.shelfName('Mr. Holodilnick thermal bag'),'Holodilnick');
assert.equal(ctx.shelfName('Lucky Scav Junk Box'),'Junk box');
assert.equal(ctx.shelfGroup('Tuna'),0);
assert.equal(ctx.shelfGroup('Analgin'),1);
assert.equal(ctx.shelfGroup('CPU'),2);
assert.equal(ctx.shelfGroup('Mechanism'),3);
assert.equal(ctx.packing('Tuna',3),'Stapel · Dosen');
const names=calc("[...rackArticles.map(a=>a[0]),...xplCases.map(a=>a[0]),...Object.keys(provisionSpecs),'CMS','AI-2','Bandage']");
for(const k of names)calc('medicalIcons').set(k,'stub');
const models=ctx.makeMedicalStock(T,null);
for(const k of names){
 const g=models.get(k);assert.ok(g,k);
 const box=new T.Box3().setFromObject(g);
 assert.ok(!box.isEmpty()&&Number.isFinite(box.max.y),k);
 if(!calc('xplCases').some(a=>a[0]===k)){
  assert.ok(box.min.y>-.025&&box.max.y<.545,k+' '+box.min.y+' '+box.max.y);
  assert.ok(box.max.x-box.min.x<=[.35,.538,.538,.64][ctx.shelfGroup(k)]+.001,k)
 }
}
for(const p of stock.concat(ctx.demoStock())){
 const copy=JSON.stringify(p);
 for(const rack of [1,2,3]){
  const list=ctx.rackPlan(p.items,rack,20);
  assert.ok(list.every(n=>models.has(n)&&list.filter(t=>n===t).length<=p.items[n]));
 }
 assert.equal(JSON.stringify(p),copy)
}
const b={syncLast:'345',taskRoster:{rows:[{}]}};
const d={updated:5,stockSync:{manual:{id:'345',areas:{Lager:{frames:2,gaps:1}}}}};
assert.equal(ctx.syncReport(b,d,0,5000).stock.kind,'review');
assert.equal(ctx.syncReport({...b,syncLast:'346'},d,0,5000).stock.kind,'missing');
assert.equal(ctx.syncReport({...b,taskRequest:'4500'},d,0,5000).tasks.kind,'active');
assert.equal(ctx.syncReport({...b,sightPaused:true,taskRequest:'4500'},d,0,5000).tasks.text.startsWith('Pausiert'),true);
console.log(models.size+' models · nine space simulations · sync states OK');
stub.createRadialGradient=stub.createLinearGradient;
let scene,camera,elapsed=0,frame=null,opened=[];
ctx.window={THREE:{...T,WebGLRenderer:class{
 shadowMap={};setPixelRatio(){}setSize(){}dispose(){}forceContextLoss(){}
 render(s,c){scene=s;camera=c;s.updateMatrixWorld(true);c.updateMatrixWorld(true)}
}}};
ctx.performance={now:()=>elapsed};const motion={matches:true};ctx.matchMedia=()=>motion;ctx.devicePixelRatio=1;
ctx.ResizeObserver=class{observe(){}disconnect(){}};
ctx.requestAnimationFrame=fn=>{fn();return 0};ctx.cancelAnimationFrame=()=>{};
const guide={},canvas={clientWidth:1024,clientHeight:580,addEventListener(){},style:{}};
const host={querySelector:s=>s==='canvas'?canvas:s==='.roomGuide'?guide:{querySelector:()=>({})}};
vm.runInNewContext(fs.readFileSync(__dirname+'/dist/room.js','utf8'),ctx);
const room=ctx.createStockRoom(host,()=>{},name=>opened.push(name));
for(const p of stock.concat(ctx.demoStock())){
 const items={};for(const [name,n] of Object.entries(p.items))items[ctx.shelfName(name)]=n;
 room.sync([1,1,1,1],items);
 assert.ok(guide.textContent.includes('von '+p.used+' Stück'),guide.textContent);
 const visible=Number(guide.textContent.split(' ')[0]);assert.ok(visible<=p.used&&(!p.used||visible>0));
}
room.sync([0,0,0,0],{});assert.ok(guide.textContent.startsWith('0 von 0'));
for(const [raw,key] of [['Ammo case','Munitionskiste'],['Weapon case','Waffenkoffer'],['Magazine case','Magazinkoffer'],['THICC items case','Großkoffer']]){
 assert.equal(ctx.shelfName(raw),key);
 assert.ok(models.get(key).getObjectByName('lid'));
 const rows=[{name:raw,side:'Lager',qty:3}];
 assert.equal(ctx.binContents(key,rows,false,()=>2).list.length,0);
 const actual=ctx.binContents(key,[...rows,{name:'test',side:raw,qty:7}],false,()=>2);
 assert.equal(actual.list[0].qty,7);assert.equal(actual.total,3);
 assert.match(actual.source,/Gemeinsam/);
}
assert.equal(ctx.binContents('Munitionskiste',[],true,()=>2).list.length,3);
room.sync([0,0,1,0],{Munitionskiste:3});
assert.ok(guide.textContent.startsWith('3 von 3'));
assert.equal(scene.children.filter(o=>o.getObjectByName('lid')).length,3);
const box=scene.children.find(o=>o.getObjectByName('lid')),lid=box.getObjectByName('lid');
const spot=box.localToWorld(new T.Vector3(0,.15,0)).project(camera);
Object.assign(canvas,{focus(){},setPointerCapture(){},getBoundingClientRect:()=>({width:1024,height:580,left:0,top:0})});
const point={button:0,clientX:(spot.x+1)*512,clientY:(1-spot.y)*290};
function click(){canvas.onpointerdown(point);canvas.onpointerup(point)}
click();assert.deepEqual(opened,['Munitionskiste']);
ctx.requestAnimationFrame=fn=>{frame=fn;return 1};motion.matches=false;
click();
for(elapsed of [100,390,800,1100]){
 const draw=frame;frame=null;draw();
 if(elapsed===390)assert.ok(lid.rotation.x<-1.5)
}
assert.equal(frame,null);assert.ok(Math.abs(lid.rotation.x)<.001);assert.equal(opened.length,2);
motion.matches=true;ctx.requestAnimationFrame=fn=>{fn();return 0};
room.sync([0,0,1,0],{Munitionskiste:26});
assert.ok(guide.textContent.startsWith('18 von 26'));
room.sync([0,0,0,0],{});
assert.equal(scene.children.filter(o=>o.getObjectByName('lid')).length,0);
room.destroy();console.log('Room and empty reset OK');
