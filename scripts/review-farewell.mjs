import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const pack=readdirSync('node_modules/.pnpm').find(n=>n.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${pack}/node_modules/sharp`);
const cards=JSON.parse(readFileSync('lib/farewell-cards.json','utf8'));
mkdirSync('outputs',{recursive:true});
for(const [name,items] of [['images',cards]]){
 const w=180,h=258,g=10,cols=4,rows=Math.ceil(items.length/cols);
 const overlays=[];
 for(const [i,c] of items.entries())overlays.push({input:await sharp(`public${c.image}`).resize(w,h,{fit:'contain',background:'#f9f8f4'}).png().toBuffer(),left:g+(i%cols)*(w+g),top:g+Math.floor(i/cols)*(h+g)});
 await sharp({create:{width:cols*(w+g)+g,height:rows*(h+g)+g,channels:3,background:'#edf0f2'}}).composite(overlays).png().toFile(`outputs/farewell-${name}-review.png`);
}
console.log('Saved image and sentence overview sheets.');
