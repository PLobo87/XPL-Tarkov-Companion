const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={};vm.runInNewContext(fs.readFileSync('dist/onboard.js','utf8'),ctx);
for(const [state,kind] of [['Aktiv · Aufgaben','on'],['Aktiv · Raid · Sparmodus','on'],['Wartet auf Tarkov','idle'],['Wartet auf Bild','idle'],['Aus','offline'],['Fehler · OCR','offline']]){
 const data={state,updated:10};
 assert.equal(ctx.readerStatus({},data,12)[0],kind);
 assert.equal(ctx.readerStatus({},data,25)[0],'offline');
 assert.equal(ctx.readerStatus({sightPaused:true},data,12)[0],'off');
}
console.log('Reader status OK');
const svc=ctx.serviceRows({}, {updated:20,state:'Wartet auf Tarkov'}, {drone:true,running:true,key:'F9'}, 'off',21);
assert.equal(svc.reader[0],true);
assert.equal(svc.reader[1],'Wartet auf Tarkov');
assert.equal(svc.drone[1],'Läuft · F9');
assert.equal(svc.relay[0],false);
const paused=ctx.serviceRows({sightPaused:true,characterSync:true},{},null,'running',21);
assert.equal(paused.outfit[1],'Pausiert');
assert.equal(paused.reader[0],false);
assert.equal(paused.drone[2],true);
assert.equal(paused.relay[0],true);
assert.equal(ctx.serviceRows({}, {}, {drone:true,running:false},null,21).drone[1],'Gestoppt');
