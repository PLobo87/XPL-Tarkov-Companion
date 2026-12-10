'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
for(const [mode,label] of [['pve','PvE'],['pvp','PvP'],['season-1','Season']]){
 const dialog={classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}};
 const nodes={'#dialog':dialog},book={sightPaused:true,characterSync:false},win={};
 const pick={dataset:{pick:mode}};
 const ctx={book,window:win,db:{mode:'pvp'},$:id=>nodes[id]??={},all:()=>[pick],go:x=>assert.equal(x,'lager')};
 for(const file of ['stock-renders','profiles','onboard'])vm.runInNewContext(fs.readFileSync(__dirname+'/dist/'+file+'.js','utf8'),ctx);
 ctx.guide(true);
 nodes['#guideScan'].onclick();
 nodes['#next'].onclick();
 pick.onclick();nodes['#guidePic'].onclick();
 for(let n=2;n<=6;n++){
  assert.ok(dialog.innerHTML.includes(n+' / 6'));
  assert.ok(!dialog.innerHTML.includes('undefined'));
  nodes['#next'].onclick();
 }
 assert.equal(dialog.open,false);
 assert.ok(win.demoNext.startsWith(label));
 assert.deepEqual(book,{sightPaused:true,characterSync:false});
 assert.equal(ctx.db.mode,'pvp');
 const demos=ctx.demoStock();
 assert.equal(demos.length,5);
 const cases=demos.find(d=>d.label==='PvP · Spezialkisten');
 assert.equal(cases.items.Munitionskiste,3);
 assert.equal(cases.used,Object.values(cases.items).reduce((a,b)=>a+b,0));
 assert.equal(demos[2].used,0);
 assert.ok(demos[1].used>demos[0].used);
}
console.log('Wizard preview passed for PvE, PvP and Season');
