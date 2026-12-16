import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharpPackage=readdirSync('node_modules/.pnpm').find(name=>name.startsWith('sharp@'));
const sharp=require(`${process.cwd()}/node_modules/.pnpm/${sharpPackage}/node_modules/sharp`);
const sources=[
 {manifest:'design/archetypes-expansion-prompts.json',directory:'artwork/archetypes-expansion'},
 {manifest:'design/archetypes-wave2-prompts.json',directory:'artwork/archetypes-wave2'},
 {manifest:'design/archetypes-wave3-prompts.json',directory:'artwork/archetypes-wave3'},
];
const manifest=sources.flatMap(source=>JSON.parse(readFileSync(source.manifest,'utf8')).map(card=>({...card,directory:source.directory})));
assert.equal(manifest.length,59,'Expected 14, 26 and 19 added archetype cards');
assert.equal(new Set(manifest.map(card=>card.id)).size,59,'Card IDs must be unique');
assert.equal(new Set(manifest.map(card=>card.title)).size,59,'Card names must be unique');
const missing=manifest.filter(card=>!existsSync(`${card.directory}/${card.filename}.png`));
if(missing.length)throw new Error(`Missing original illustrations: ${missing.map(card=>card.title).join(', ')}`);
mkdirSync('public/cards/library',{recursive:true});
const cards=[{id:1000,title:'Искатель',theme:'Архетипические карты',image:'/cards/library/archetypes-01.webp',thumbnail:'/cards/library/archetypes-01-thumb.webp'}];
for(const card of manifest){
 const source=`${card.directory}/${card.filename}.png`;
 const image=`/cards/library/${card.filename}.webp`,thumbnail=`/cards/library/${card.filename}-thumb.webp`;
 if(!existsSync(`public${image}`))await sharp(source).resize({width:840,withoutEnlargement:true}).webp({quality:85}).toFile(`public${image}`);
 if(!existsSync(`public${thumbnail}`))await sharp(source).resize({width:384,withoutEnlargement:true}).webp({quality:82}).toFile(`public${thumbnail}`);
 cards.push({id:card.id,title:card.title,theme:'Архетипические карты',image,thumbnail});
}
assert.equal(cards.length,60,'The expanded deck must contain 60 cards');
assert.equal(new Set(cards.map(card=>card.title)).size,60,'Do not duplicate the existing Seeker or other names');
writeFileSync('lib/archetype-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log(JSON.stringify({prepared:manifest.length,total:cards.length}));
