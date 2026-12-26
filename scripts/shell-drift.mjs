// Drift check between Playground's shells and the Explorer sources derived from them.
// dist/explorer/index.html and dist/explorer/studio.js are hand-edited sources that began as copies of Playground's
// dist/index.html and dist/studio.js. Nothing copies later Playground changes across, so this check records the
// Playground files Explorer was last reconciled with and fails as soon as either changes.
//   node scripts/shell-drift.mjs           check (tools/check.sh runs this)
//   node scripts/shell-drift.mjs --accept  after porting (or deliberately not porting) a Playground change into Explorer
// Script ?v= values are ignored on both sides: Explorer stamps its own (scripts/stamp-versions.mjs).
import {readFileSync,writeFileSync,mkdtempSync} from 'fs';
import {createHash} from 'crypto';
import {join,dirname} from 'path';
import {tmpdir} from 'os';
import {fileURLToPath} from 'url';
import {execFileSync} from 'child_process';

const self=fileURLToPath(import.meta.url),root=join(dirname(self),'..');
// <base> Playground file -> [Explorer source, git blob id of the reconciled Playground file, sha256 of it normalised]
const BASE={
 'dist/index.html':['dist/explorer/index.html','7798e8cfe2bf465a14ac9db19d95c1c493f11a1e','25936ce43d17ff92029e074353f76b618b3bfe17be1bf2c9be30dc7e486c27b8'],
 'dist/studio.js':['dist/explorer/studio.js','0c853d936f2b03c40f2033bed88ea2f250a0d44e','12adc6fbefa63fdf7888cfebb1eb7c9408c8345bb928cb5da0a27c54dfadb54b'],
};
// </base>
const norm=s=>s.replace(/\?v=[^"'\s)&]*/g,'');
const sha=s=>createHash('sha256').update(norm(s)).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']});

if(process.argv.includes('--accept')){
 const rows=Object.keys(BASE).map(f=>{const b=readFileSync(join(root,f));
  return " '"+f+"':['"+BASE[f][0]+"','"+blob(b)+"','"+sha(b.toString('utf8'))+"'],"});
 const src=readFileSync(self,'utf8').replace(/(\/\/ <base>[^\n]*\nconst BASE=\{\n)[\s\S]*?(\n\};\n\/\/ <\/base>)/,(m,a,b)=>a+rows.join('\n')+b);
 writeFileSync(self,src);
 console.log('shell-drift: recorded '+Object.keys(BASE).join(', ')+' as reconciled with Explorer');
 process.exit(0);
}

let failed=false;
for(const [file,[explorer,id,digest]] of Object.entries(BASE)){
 const now=readFileSync(join(root,file),'utf8');
 if(sha(now)===digest)continue;
 failed=true;
 console.log('SHELL DRIFT: '+file+' changed since Explorer ('+explorer+') was last reconciled with it.');
 let old=null;
 try{old=git('cat-file','blob',id)}catch{}
 if(old===null){console.log('  Reconciled copy is blob '+id+', not in this clone. Compare with: git log -p -- '+file);continue}
 const tmp=mkdtempSync(join(tmpdir(),'shell-drift-')),a=join(tmp,'reconciled'),b=join(tmp,'playground');
 writeFileSync(a,norm(old));writeFileSync(b,norm(now));
 let diff='';
 try{git('diff','--no-index','-U0','--no-color',a,b)}catch(e){diff=e.stdout||''}
 const mine=new Set(norm(readFileSync(join(root,explorer),'utf8')).split('\n'));
 for(const hunk of diff.split(/\n(?=@@)/).slice(1)){
  const lines=hunk.split('\n'),gone=lines.filter(l=>l[0]==='-').map(l=>l.slice(1));
  const where=gone.length?gone.every(l=>mine.has(l))?'Explorer has the old text verbatim: port the change.':
   gone.some(l=>mine.has(l))?'Explorer has part of the old text: port by hand.':'Explorer has diverged here: decide whether it applies.':'Pure addition: decide whether Explorer wants it.';
  console.log('  '+lines[0]+'  '+where);
  for(const l of lines.slice(1))console.log('    '+(l.length>220?l.slice(0,220)+'...':l));
 }
}
if(failed){
 console.log('Port what applies into the Explorer source, then run: node scripts/shell-drift.mjs --accept');
 process.exit(1);
}
console.log('shell-drift: Explorer is reconciled with '+Object.keys(BASE).join(', '));
