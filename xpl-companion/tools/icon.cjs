const fs=require('node:fs'),path=require('node:path');
const sharp=require('sharp');
const dir=path.join(__dirname,'../dist');
async function render(name,size){
 return sharp(path.join(dir,name+'.svg'),{density:600}).resize(size,size).png().toBuffer();
}
(async()=>{
 // Reuse frame 8 of the same 10-column atlas as drone.py.
 const sprite=await sharp(path.join(dir,'drone-frames.png')).extract({left:8*144,top:0,width:144,height:100}).png().toBuffer();
 const brand=fs.readFileSync(path.join(dir,'brand.svg'),'utf8');
 const mark=brand.slice(brand.indexOf('<path'),brand.indexOf('</svg>'));
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="shell" x2="0" y2="1"><stop stop-color="#293b48"/><stop offset="1" stop-color="#08131c"/></linearGradient></defs>'+
 '<rect x="1" y="1" width="126" height="126" rx="29" fill="url(#shell)" stroke="#425663" stroke-width="2"/>'+
 '<g transform="translate(64 64) scale(1.86) translate(-32.5 -32)">'+mark+'</g>'+
 '<image transform="translate(132 -5) scale(-1 1)" x="0" y="-9" width="116" height="80.56" href="data:image/png;base64,'+sprite.toString('base64')+'"/></svg>';
 fs.writeFileSync(path.join(dir,'icon.svg'),svg);
 const sizes=[16,20,24,32,40,48,64,96,128,256];
 const chunks=await Promise.all(sizes.map(n=>render('icon',n)));
 const head=Buffer.alloc(6+16*sizes.length);
 head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
 let off=head.length;
 sizes.forEach((n,i)=>{
  const k=6+i*16;head[k]=head[k+1]=n%256;
  head.writeUInt16LE(1,k+4);head.writeUInt16LE(32,k+6);
  head.writeUInt32LE(chunks[i].length,k+8);head.writeUInt32LE(off,k+12);off+=chunks[i].length;
 });
 fs.writeFileSync(path.join(dir,'xpl.ico'),Buffer.concat([head,...chunks]));
 if(process.argv[2])await sharp({create:{width:520,height:260,channels:4,background:'#131d26'}}).composite(
  await Promise.all(['brand','icon'].map(async(name,i)=>({input:await render(name,200),left:30+260*i,top:30})))
 ).png().toFile(process.argv[2]);
})().catch(err=>{console.error(err);process.exitCode=1});
