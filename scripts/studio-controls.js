 async function loadDocumentary(name){
  try{
   await Documentary.catalog();
   const a=Documentary.scene(name);
   if(!a)throw Error('Choose a planet with a modeled transit.');
   if(!state.active||rendering)return;
   pause();commit();snapshot();choose(Documentary.sequence(a,tiers[tier].radius,portrait,square));
   write('FilmStatus','Sky flight, orbital view and transit · '+name);seek(.795)
  }catch(err){write('FilmStatus',err.message)}
 }
 bind('Details',()=>{pause();TargetInspector.open(film.documentary)});
 bind('Story',()=>loadDocumentary(getEl('Subject').value.trim()));
 getEl('Annotation').onchange=()=>{
  if(!film.documentary)return;
  const value=getEl('Annotation').value.trim();snapshot();own();film.annotation=value;storeCut();dirty=true
 };
 getEl('Subject').oninput=async()=>{
  const value=getEl('Subject').value.trim().toLowerCase();
  try{
   const list=await Documentary.catalog(),matches=[];
   for(const name of list.keys()){
    if(name.toLowerCase().includes(value)&&Documentary.scene(name)){
     const o=document.createElement('option');o.value=name;matches.push(o)
    }
    if(matches.length===24)break
   }
   getEl('Subjects').replaceChildren(...matches)
  }catch{write('FilmStatus','Planet catalog unavailable.')}
 };
 if(deep.has('film'))requestAnimationFrame(()=>{if(!state.active)enter(0);loadDocumentary(deep.get('film'))});
