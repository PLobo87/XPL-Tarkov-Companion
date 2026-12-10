const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={esc:s=>String(s).replaceAll('<','&lt;').replaceAll('"','&quot;'),dt:String};
for(const name of ['quest-index','quest-cards'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),ctx);
assert.equal(ctx.questMeta({quest:'Bad Habit'}).type,'hand');
assert.equal(ctx.questMeta({quest:'Search Mission'}).type,'visit');
assert.match(ctx.questMeta({quest:"what's on the Flash Drive?"}).href,/Flash_Drive%3F/);
assert.match(ctx.questMeta({quest:'Falling Skies'}).href,/wiki\/Falling_Skies$/);
assert.match(ctx.questMeta({quest:'Find and transfer',type:'Operational'}).href,/Special:Search/);
const html=ctx.questCard({quest:'<bad>"',trader:'<trader>',progress:0},'<test>');
assert.doesNotMatch(html,/<bad>|<test>|<trader>/);assert.match(html,/value="0"/);
assert.match(html,/noopener noreferrer/);
const values=vm.runInNewContext('Object.entries(questIndex)',ctx);
for(const [quest] of values){
 const u=new URL(ctx.questMeta({quest}).href);
 assert.equal(u.host,'escapefromtarkov.fandom.com');assert.ok(u.pathname.startsWith('/wiki/'));
}
console.log(values.length+' Wiki targets checked');
assert.equal(ctx.filterCatalog('new beginning','','').length,4);
assert.equal(new Set(ctx.filterCatalog('new beginning','','').map(r=>ctx.questMeta(r).href)).size,4);
assert.ok(ctx.filterCatalog('search mission woods','PvP','visit').length);
assert.ok(ctx.filterCatalog('','PvE','').length>450);
assert.equal(ctx.filterCatalog('','Story','').length,10);
assert.equal(ctx.filterCatalog('zzz-unknown','','').length,0);
for(const row of ctx.filterCatalog('','','')){
 const meta=ctx.questMeta(row);
 assert.ok(!meta.href.includes('Special:Search'));
 assert.match(meta.icon,/<svg/);
 if(row.ids.length)assert.match(meta.art,/https:\/\/assets\.tarkov\.dev\/[a-f0-9]{24}\.webp/);
}
