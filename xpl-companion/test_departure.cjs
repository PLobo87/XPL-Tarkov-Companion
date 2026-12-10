'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = {};
vm.runInNewContext(fs.readFileSync(__dirname+'/dist/sight.js','utf8'),context);
const {departureStage,raidTimeLeft} = context;
const data={inRaid:true,updated:1000,state:'Aktiv · Raid · Sparmodus',timer:{at:995,seconds:185}};
assert.equal(raidTimeLeft(data,1000,false),180);
for(const [sec,msg] of [[601,''],[600,'Ausgänge prüfen · zweimal O'],[301,'Ausgänge prüfen · zweimal O'],[300,'Aufbruch planen'],[181,'Aufbruch planen'],[180,'Jetzt zum Ausgang'],[61,'Jetzt zum Ausgang'],[60,'Letzte Minute'],[1,'Letzte Minute'],[0,'']]){
 assert.equal(departureStage(sec),msg);
}
for(const change of [{timer:null},{inRaid:false},{updated:986},{state:'Wartet auf Tarkov'},{timer:{at:955,seconds:80}},{timer:{at:1001,seconds:180}},{timer:{at:998,seconds:1}}]){
 assert.equal(raidTimeLeft({...data,...change},1000,false),0);
}
assert.equal(raidTimeLeft(data,1000,true),0);
assert.equal(raidTimeLeft({...data,timer:{at:956,seconds:110}},1000,false),66);
console.log('Raid countdown tests OK');
const stream=Array.from({length:1050},(_,i)=>({at:i+1,text:'Sichtung '+i}));
const trimmed=context.mergeSightings(stream,[stream[1049],{at:0,text:'bad'}]);
assert.equal(trimmed.length,1000);assert.equal(trimmed[0].at,1050);assert.equal(trimmed.at(-1).at,51);
const disk={getItem:k=>k==='pvp'?JSON.stringify(trimmed):'[]'};
assert.equal(context.storedSightings(disk,'pve').length,0);
assert.equal(context.storedSightings(disk,'pvp').length,1000);
assert.equal(context.storedSightings({getItem:()=>'{broken'},'pvp').length,0);
const water='Inventar · AI-2, Croutons, Water +3';
const sample=context.inventorySample(water);
assert.equal(sample.count,6);assert.equal(sample.names[2],'Water');
assert.equal(context.inventorySample('Inventar · AI-2, Croutons, Water · weitere Arten: 3').count,6);
assert.equal(context.sightingGroups([100,92,81,35].map(at=>({at,text:water}))).length,2);
assert.equal(context.sightingGroups([{at:10,text:water},{at:8,text:'Aufgabe'},{at:7,text:water}]).length,3);
assert.doesNotMatch(context.sightLabel({text:water}),/Water|\+/);
context.window={};context.esc=String;
vm.runInNewContext(fs.readFileSync('dist/sighting-icons.js','utf8'),context);
// Public builds omit optional item art. Check text fallback and fixture icons.
context.window.sightingIcons={};
assert.doesNotMatch(context.sightMarkup(context.sightingGroups([{at:1,text:water}])[0]),/<img /);
for(const item of sample.names)context.window.sightingIcons[item]='data:image/webp;base64,AA==';
const result=context.sightMarkup(context.sightingGroups([{at:1,text:water}])[0]);
assert.equal(result.match(/<img /g).length,3);
assert.match(result,/6 Artikelarten/);

const raidGroups=context.sightingGroups([{at:10,text:'Beute · Water'},{at:9,text:'Beute · Water'},{at:8,text:'Inventar · Water'}]);
assert.equal(raidGroups.length,2);
assert.match(context.sightMarkup(raidGroups[0]),/Beute · 1 Artikelart/);
assert.match(context.sightMarkup(raidGroups[1]),/Inventar · 1 Artikelart/);
