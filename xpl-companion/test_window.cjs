const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/dist/main.js','utf8');
const start=src.indexOf('const wideButton=');
const btn={setAttribute(k,v){this[k]=v}};
let entered=0,exited=0,notice='';
const document={addEventListener(){},documentElement:{requestFullscreen(){entered++}},exitFullscreen(){exited++}};
const window={innerWidth:1920,innerHeight:1080,addEventListener(){}};
const ctx={window,screen:{width:1920,height:1080},document,$:()=>btn,ico:()=>'',toast:x=>notice=x};
vm.runInNewContext(src.slice(start,src.indexOf('\n};',start)+3),ctx);
(async()=>{
 await btn.onclick();assert.equal(entered,0);assert.match(notice,/F11/);
 window.innerHeight=920;await btn.onclick();assert.equal(entered,1);
 document.fullscreenElement={};await btn.onclick();assert.equal(exited,1);
 console.log('Window and nested fullscreen checks OK');
})().catch(err=>{console.error(err);process.exitCode=1});
