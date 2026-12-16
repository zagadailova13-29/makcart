import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharpPackage=readdirSync('node_modules/.pnpm').find(name=>name.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${sharpPackage}/node_modules/sharp`);
const {images,sentences}=JSON.parse(readFileSync('design/farewell-prompts.json','utf8'));
assert.equal(images.length,64);assert.equal(sentences.length,0);
assert.equal(new Set([...images,...sentences].map(c=>c.id)).size,64);
const missing=images.filter(c=>!existsSync(`artwork/farewell/${c.filename}.png`));
assert.equal(missing.length,0,`Missing images: ${missing.map(c=>c.filename).join(', ')}`);
mkdirSync('public/cards/library',{recursive:true});
const cards=[];
for(const [index,card] of images.entries()){
 const image=`/cards/library/${card.filename}.webp`,thumbnail=`/cards/library/${card.filename}-thumb.webp`;
 if(!existsSync(`public${image}`))await sharp(`artwork/farewell/${card.filename}.png`).resize({width:840,withoutEnlargement:true}).webp({quality:85}).toFile(`public${image}`);
 if(!existsSync(`public${thumbnail}`))await sharp(`artwork/farewell/${card.filename}.png`).resize({width:384,withoutEnlargement:true}).webp({quality:82}).toFile(`public${thumbnail}`);
 cards.push({id:card.id,title:`Образ ${index+1}`,theme:'Проститься, чтобы жить',image,thumbnail});
}
writeFileSync('lib/farewell-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log(JSON.stringify({illustrations:64,total:cards.length}));
