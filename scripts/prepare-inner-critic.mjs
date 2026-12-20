import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const cards=JSON.parse(readFileSync('design/inner-critic-prompts.json','utf8'));
if(cards.length!==64||new Set(cards.map(c=>c.id)).size!==64)throw Error('Invalid manifest');
execFileSync('/usr/bin/swift',['scripts/render-inner-critic.swift'],{stdio:'inherit',env:{...process.env,SWIFT_MODULECACHE_PATH:'/tmp/anyma-swift-cache',CLANG_MODULE_CACHE_PATH:'/tmp/anyma-clang-cache'}});
for(const c of cards){
 const source='public/cards/library/'+c.filename+'.jpg';
 const thumb='public/cards/library/'+c.filename+'-thumb.jpg';
 execFileSync('/usr/bin/sips',['-Z','512',source,'--out',thumb],{stdio:'ignore'});
}
console.log('Prepared',cards.length,'named cards and thumbnails');
