import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharpPackage=readdirSync('node_modules/.pnpm').find(name=>name.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${sharpPackage}/node_modules/sharp`);
const manifest=JSON.parse(readFileSync('design/people-prompts.json','utf8'));
assert.ok(manifest.length>0);
assert.equal(new Set(manifest.map(card=>card.id)).size,manifest.length,'Card IDs must be unique');
const missing=manifest.filter(card=>!existsSync(`artwork/people/${card.filename}.png`));
if(missing.length)throw new Error(`Missing original illustrations: ${missing.map(card=>card.title).join(', ')}`);
mkdirSync('public/cards/library',{recursive:true});
const cards=[];
for(const card of manifest){
 const source=`artwork/people/${card.filename}.png`;
 const image=`/cards/library/${card.filename}.webp`,thumbnail=`/cards/library/${card.filename}-thumb.webp`;
 await sharp(source).resize({width:840,withoutEnlargement:true}).webp({quality:85}).toFile(`public${image}`);
 await sharp(source).resize({width:384,withoutEnlargement:true}).webp({quality:82}).toFile(`public${thumbnail}`);
 cards.push({id:card.id,title:card.title,theme:'Люди и отношения',image,thumbnail});
}
writeFileSync('lib/people-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log(JSON.stringify({prepared:cards.length,total:14+cards.length}));
