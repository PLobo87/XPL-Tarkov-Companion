'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const storage=new Map(),writes=[],modes=['pve','pvp','season-1'];
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
function boot(mode){
 const dialog={classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}};
 const nodes={'#dialog':dialog},book={sightPaused:true},win={};
 const ctx={book,window:win,db:{mode},$:id=>id!=='#dialog'&&!dialog.innerHTML.includes('id="'+id.slice(1)+'"')?null:(nodes[id]??={append(){},dataset:{}}),all:()=>[],localStorage,
 document:{createElement:()=>({dataset:{}})},saveChain:Promise.resolve(),api:async(path,snap)=>writes.push({mode,path,snap}),structuredClone,go:dest=>assert.equal(dest,'sync')};
 for(const file of ['stock-renders','profiles','onboard'])vm.runInNewContext(fs.readFileSync(__dirname+'/dist/'+file+'.js','utf8'),ctx);
 ctx.guide();
 return {dialog,nodes,book,ctx}
}
(async()=>{
 for(const mode of modes.slice(0,2)){
  let ui=boot(mode);
  assert.match(ui.dialog.innerHTML,/1 \/ 6/);
  const old=writes.length;
  ui.nodes['#guideScan'].onclick();await ui.nodes['#next'].onclick();
  ui.nodes['#guidePic'].onclick();await ui.nodes['#next'].onclick();ui.nodes['#later'].onclick();
  assert.equal(writes.length,old);assert.equal(ui.book.sightPaused,true);
  ui=boot(mode);assert.match(ui.dialog.innerHTML,/3 \/ 6/);
  for(let n=3;n<=6;n++)await ui.nodes['#next'].onclick();
  assert.equal(writes.length,old+1);
  assert.equal(writes.at(-1).snap.characterSync,true);assert.equal(writes.at(-1).snap.sightPaused,false);
  assert.equal(storage.has('xpl.guide.'+mode),false);
 }
 const ui=boot('pvp'),source={stockSync:{manual:{areas:{Lager:{items:{CMS:1}}}}}},original=structuredClone(source);
 vm.runInNewContext(fs.readFileSync(__dirname+'/dist/lager.js','utf8'),ui.ctx);
 for(const test of ui.ctx.demoStock().concat(ui.ctx.spaceScenarios())){
  const before=JSON.stringify(ui.ctx.latestStock(source,{}));
  const entries=ui.ctx.latestStock({stockSync:{manual:{areas:{Lager:test}}}},{});
  assert.equal(entries.reduce((s,t)=>s+t.qty,0),test.used);
  assert.equal(JSON.stringify(ui.ctx.latestStock(source,{})),before);
 }
 assert.deepEqual(original,source);console.log('First setup, resume, confirmation and 13 isolated scenarios OK')
})().catch(err=>{console.error(err);process.exitCode=1});
