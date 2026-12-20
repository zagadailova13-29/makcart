import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const manifest=JSON.parse(readFileSync('design/self-portrait-prompts.json','utf8'));
assert.equal(manifest.length,64);
assert.equal(new Set(manifest.map(c=>c.id)).size,64);
const missing=manifest.filter(c=>!existsSync(`artwork/self-portrait/${c.filename}.png`));
if(missing.length)throw Error('Missing: '+missing.map(c=>c.filename).join(', '));
mkdirSync('public/cards/library',{recursive:true});
const cards=[];
for(const c of manifest){
 const source=`artwork/self-portrait/${c.filename}.png`;
 const image=`/cards/library/${c.filename}.jpg`,thumbnail=`/cards/library/${c.filename}-thumb.jpg`;
 for(const [target,size] of [[image,1120],[thumbnail,512]]){
  execFileSync('/usr/bin/sips',['-s','format','jpeg','-s','formatOptions','85','-Z',String(size),source,'--out','public'+target],{stdio:'ignore'});
 }
 cards.push({id:c.id,title:c.title,theme:'Метафорический автопортрет',image,thumbnail});
}
writeFileSync('lib/self-portrait-cards.json',JSON.stringify(cards,null,2)+'\n');
console.log('Prepared',cards.length,'cards');
