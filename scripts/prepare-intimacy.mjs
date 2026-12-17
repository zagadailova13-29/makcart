import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const pack=readdirSync('node_modules/.pnpm').find(name=>name.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${pack}/node_modules/sharp`);
const manifest=JSON.parse(readFileSync('design/intimacy-import.json','utf8'));
assert.equal(manifest.cards.length,39);
assert.equal(new Set(manifest.cards.map(c=>c.id)).size,39);
mkdirSync('public/cards/library',{recursive:true});
const cards=[];
for(const [index,card] of manifest.cards.entries()){
 const source=`artwork/intimacy/${card.filename}.png`;
 const image=`/cards/library/${card.filename}.webp`,thumbnail=`/cards/library/${card.filename}-thumb.webp`;
 await sharp(source).rotate().resize({width:840,withoutEnlargement:true}).webp({quality:88}).toFile(`public${image}`);
 await sharp(source).rotate().resize({width:384,withoutEnlargement:true}).webp({quality:84}).toFile(`public${thumbnail}`);
 cards.push({id:card.id,title:`Образ ${index+1}`,theme:manifest.title,image,thumbnail});
}
writeFileSync('lib/intimacy-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log(JSON.stringify({deck:manifest.title,total:cards.length}));
