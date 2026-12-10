const sharp=require('sharp');
(async()=>{for(const m of require('../dist/maps/index.json')){const f='dist'+m.src;await sharp(f,{density:110}).resize(1420,1300,{fit:'inside'}).png().toFile(f.replace('.svg','.overlay.png'));console.log(m.name)}})()
