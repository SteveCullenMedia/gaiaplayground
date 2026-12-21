// The production ExplorerURL module (navigation.js, between its markers), for harnesses that load
// earth.js, host-population.js, space-flight.js or workspace.js without the rest of navigation.js.
const fs=require('node:fs');
const nav=fs.readFileSync(require('node:path').join(__dirname,'..','dist/explorer/navigation.js'),'utf8');
const a=nav.indexOf('// ExplorerURL begin'),b=nav.indexOf('// ExplorerURL end');
if(a<0||b<a)throw Error('ExplorerURL markers missing in navigation.js');
module.exports={source:nav.slice(a,b)};
