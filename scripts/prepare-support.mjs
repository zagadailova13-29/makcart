import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharpPackage=readdirSync('node_modules/.pnpm').find(name=>name.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${sharpPackage}/node_modules/sharp`);
const manifest=JSON.parse(readFileSync('design/inner-support-prompts.json','utf8'));
assert.equal(manifest.length,30,'The resource deck must contain exactly 30 cards');
assert.equal(new Set(manifest.map(card=>card.id)).size,30,'Card IDs must be unique');
const missing=manifest.filter(card=>!existsSync(`artwork/inner-support/${card.filename}.png`));
if(missing.length)throw new Error(`Missing original illustrations: ${missing.map(card=>card.title).join(', ')}`);
mkdirSync('public/cards/library',{recursive:true});
const cards=[];
for(const card of manifest){
 const source=`artwork/inner-support/${card.filename}.png`;
 const image=`/cards/library/${card.filename}.webp`,thumbnail=`/cards/library/${card.filename}-thumb.webp`;
 await sharp(source).resize({width:840,withoutEnlargement:true}).webp({quality:85}).toFile(`public${image}`);
 await sharp(source).resize({width:384,withoutEnlargement:true}).webp({quality:82}).toFile(`public${thumbnail}`);
 cards.push({id:card.id,title:card.title,theme:'Внутренняя опора',image,thumbnail});
}
writeFileSync('lib/inner-support-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log(JSON.stringify({prepared:cards.length,total:30}));
