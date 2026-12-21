const espree=require('espree'),fs=require('fs'),path=require('path');
const D='/home/user/gaiaplayground/dist/';
function pageScripts(html,base){return [...fs.readFileSync(html,'utf8').matchAll(/<script src="([^"?]+)/g)].map(m=>path.resolve(base,m[1]))}
const page=process.argv[2]||'explorer';
const files= page==='explorer'? pageScripts(D+'explorer/index.html',D) : pageScripts(D+'explorer/research/index.html',D+'explorer/research/');
const html=fs.readFileSync(page==='explorer'?D+'explorer/index.html':D+'explorer/research/index.html','utf8');
const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
const decl=new Map();
for(const f of files){const ast=espree.parse(fs.readFileSync(f,'utf8'),{ecmaVersion:2024});
 for(const n of ast.body){
  if(n.type==='VariableDeclaration')for(const d of n.declarations){const walk=p=>{if(!p)return;if(p.type==='Identifier')decl.set(p.name,f);else if(p.type==='ObjectPattern')p.properties.forEach(q=>walk(q.value||q.argument));else if(p.type==='ArrayPattern')p.elements.forEach(walk);else if(p.type==='AssignmentPattern')walk(p.left);else if(p.type==='RestElement')walk(p.argument)};walk(d.id)}
  else if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')decl.set(n.id.name,f);
 }
 for(const m of fs.readFileSync(f,'utf8').matchAll(/(?:window|globalThis|self)\.([A-Za-z_$][\w$]*)\s*=[^=]/g))decl.set(m[1],decl.get(m[1])||f+'(window)');
}
const out=JSON.parse(fs.readFileSync('out.json','utf8'));
const rel=f=>f.replace(/.*\/src\//,'');
const want=new Set(files.map(f=>f.replace(D,'')));
const res={};
for(const r of out){const k=rel(r.filePath);if(!want.has(k))continue;
 for(const m of r.messages){if(m.ruleId!=='no-undef')continue;const n=m.message.match(/'(.+)'/)[1];
  if(decl.has(n))continue;if(['module','require','define','global','exports'].includes(n))continue;
  (res[n]??=[]).push(k+':'+m.line+(ids.has(n)?' [element id]':''))}}
for(const n in res)console.log(n,res[n].slice(0,6).join(' '),res[n].length>6?'+'+(res[n].length-6):'');
console.log('scripts',files.length);
