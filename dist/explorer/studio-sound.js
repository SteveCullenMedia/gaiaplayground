// Studio uses the same mono mix for its preview, WAV and video tracks.
// Only score, levels and start time enter a project. User audio stays in RAM.
const StudioSound=(()=>{
 const rate=48000,maxSeconds=60;
 const limit=(value,max,fallback)=>Number.isFinite(value)?Math.min(max,Math.max(0,value)):fallback;
 const duration=sec=>Math.max(1,limit(sec,maxSeconds,20));
 const clean=(v={})=>({
  score:['dawn','orbit'].includes(v?.score)?v.score:'none',
  music:limit(v?.music,100,48),voice:limit(v?.voice,100,90),offset:limit(v?.offset,maxSeconds,0)
 });
 let prefs=clean(),clip=null,score=null,cache=null,context=null,preview=null,ticket=0,mic=null,bridge;
 const ui={};
 const settings=()=>({...prefs});
 const enabled=()=>!!((prefs.score!=='none'&&prefs.music>0)||(clip&&prefs.voice>0&&prefs.offset<duration(bridge?.duration())));
 const status=msg=>{if(ui.status)ui.status.textContent=msg};
 const wave=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
 // Original arrangements. A slow open-fifth pad carries a second, brighter
 // sequence of decaying tones. Each voice has independent pitch drift.
 function music(name,seconds,n){
  if(score?.name===name&&score.n===n)return score.pcm;
  const pcm=new Float32Array(n),pulse=name==='orbit';
  const changes=pulse?[[38,45,50,53,64],[34,41,50,53,60],[41,48,52,57,65],[36,43,50,52,55]]:
   [[38,45,54,57,64],[33,40,52,59,61],[35,42,50,57,66],[31,38,50,54,59]];
  const bars=Math.max(2,Math.round(seconds/(pulse?3.3:5.1))),bar=seconds/bars;
  function voice(midi,start,hold,attack,decay,level,bell){
   const step=440*2**((midi-69)/12)*4096/rate;
   const end=Math.min(n,Math.ceil((start+hold+decay)*rate));
   let a=0,b=0;
   for(let i=Math.round(start*rate);i<end;){
    const t=i/rate-start,fade=Math.max(0,Math.min(1,t/attack,1-(t-hold)/decay));
    const amp=level*fade*fade*(3-2*fade)*(bell?Math.exp(-t*2.7):.92+.08*Math.sin(t*2.4));
    const pitch=step*(1+.0018*Math.sin(.86*t+midi));
    const j=Math.min(end,i+48);
    for(;i<j;i++){
     pcm[i]+=amp*(wave[a&4095]+wave[b&4095]*(bell ? .29 : .55)+.16*wave[(a*2)&4095]);
     a+=step;b+=pitch*(bell?3.006:1.003)
    }
   }
  }
  for(let i=0;i<bars;i++){
   const chord=changes[i%4],start=i*bar;
   chord.forEach((key,j)=>voice(key,start+j*.037,bar*.87,.42+j*.13,Math.min(2,bar*.63),[.121,.068,.063,.044,.038][j],false));
   const pattern=pulse?[1,3,2,4,1,3,2,3]:[3,4,2];
   pattern.forEach((j,k)=>{
    const at=start+bar*k/pattern.length;
    voice(chord[j]+12,at,0.13,pulse ? .019 : .08,1.55,pulse ? .083 : .071,true);
    voice(chord[j]+12,at+.39,.09,.04,1.1,.023,true)
   })
  }
  const delay=Math.round(rate*.247),edge=Math.min(rate*1.25,n*.16);
  for(let i=0;i<n;i++){
   const value=pcm[i]+(i>=delay?pcm[i-delay]*.25:0);
   pcm[i]=value*Math.min(1,i/(rate*.3),(n-i-1)/edge)
  }
  score={name,n,pcm};return pcm
 }
 function mix(sec){
  const seconds=duration(sec),n=Math.round(seconds*rate),offset=Math.round(rate*prefs.offset);
  const voice=clip&&prefs.voice>0&&offset<n?clip.samples:null;
  const useMusic=prefs.score!=='none'&&prefs.music>0;
  if(!voice&&!useMusic)return null;
  if(cache?.length===n)return cache;
  const bed=useMusic?music(prefs.score,seconds,n):null;
  const pcm=new Float32Array(n),last=Math.min(n,offset+(voice?.length||0));
  // Speech ducks the score with a short look-ahead and slow recovery.
  const gain=prefs.music/100,volume=prefs.voice/100;
  let duck=1;
  for(let i=0;i<n;i+=480){
   const end=Math.min(n,i+480);
   let peak=0;
   if(voice)for(let j=Math.max(i,offset);j<Math.min(last,end+2400);j+=6)peak=Math.max(peak,Math.abs(voice[j-offset])*volume);
   const target=1-.68*Math.min(1,peak*18);
   const step=(target-duck)*(target<duck ? .45 : .028)/480;
   for(let t=i;t<end;t++){
    duck+=step;
    const line=t>=offset&&t<last?voice[t-offset]*volume*Math.min(1,(t-offset)/720,(last-1-t)/1440):0;
    const sample=line+(bed?bed[t]*gain*duck:0);
    pcm[t]=Math.max(-1,Math.min(1,sample/(1+Math.abs(sample)*.16)))
   }
  }
  cache=pcm;return pcm
 }
 function wav(samples){
  const bytes=new ArrayBuffer(44+samples.length*2),v=new DataView(bytes);
  const tag=(i,s)=>{for(const a of s)v.setUint8(i++,a.charCodeAt(0))};
  const short=(i,x)=>v.setUint16(i,x,true),int=(i,x)=>v.setUint32(i,x,true);
  tag(0,'RIFF');int(4,bytes.byteLength-8);tag(8,'WAVEfmt ');int(16,16);short(20,1);short(22,1);
  int(24,rate);int(28,rate*2);short(32,2);short(34,16);tag(36,'data');int(40,samples.length*2);
  for(let i=0;i<samples.length;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
  return new Blob([bytes],{type:'audio/wav'})
 }
 function download(){
  const pcm=mix(bridge.duration());
  if(!pcm){status('Choose a score or add narration first.');return}
  const a=document.createElement('a'),url=URL.createObjectURL(wav(pcm));
  a.href=url;a.download='Gaia-soundtrack.wav';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 function audio(){
  if(!context||context.state==='closed'){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)throw Error('Audio unavailable');
   context=new Audio()
  }
  return context
 }
 function source(c,samples,output){
  const data=c.createBuffer(1,samples.length,rate);data.getChannelData(0).set(samples);
  const node=c.createBufferSource();node.buffer=data;node.connect(output);return node
 }
 function silent(){
  const old=preview;preview=null;
  if(old){try{old.node.stop()}catch{}old.node.disconnect()}
 }
 function play(position,sec,speed=1){
  silent();
  if(mic||position>=1||!enabled())return;
  try{
   const c=audio();
   if(c.state!=='running')c.resume().catch(()=>status('Tap Play to enable sound.'));
   const pcm=mix(sec);if(!pcm)return;
   const node=source(c,pcm,c.destination);node.playbackRate.value=speed;
   const start=position*sec,time=c.currentTime;
   node.start(time,start);preview={node,start,speed,sec,time}
  }catch{status('Audio preview unavailable. You can download the WAV mix.')}
 }
 function sync(position,sec,speed=1){
  if(mic||!enabled())return;
  const prior=preview;
  if(!prior)return;
  const clock=prior.start+(context.currentTime-prior.time)*prior.speed;
  if(prior.speed!==speed||prior.sec!==sec||Math.abs(clock-position*sec)>.16)play(position,sec,speed)
 }
 async function stream(sec){
  const c=audio();await c.resume();
  const samples=mix(sec);
  if(c.state!=='running'||!samples||!c.createMediaStreamDestination)throw Error('No audio stream');
  const out=c.createMediaStreamDestination(),node=source(c,samples,out);
  const track=out.stream.getAudioTracks()[0];
  if(!track)throw Error('Audio capture unavailable');
  return {track,start:()=>node.start(),stop(){
   try{node.stop()}catch{}
   node.disconnect();out.disconnect();track.stop()
  }}
 }
 // Downmix in memory and convert the device's decode rate to the export rate.
 function decoded(buffer){
  const n=Math.min(rate*maxSeconds,Math.floor(buffer.duration*rate));
  if(!n||!buffer.numberOfChannels)throw Error('No audio');
  const samples=new Float32Array(n),ratio=buffer.sampleRate/rate;
  for(let j=0;j<buffer.numberOfChannels;j++){
   const ch=buffer.getChannelData(j);
   for(let i=0;i<n;i++){
    const t=i*ratio,k=Math.floor(t),a=ch[k]||0;
    samples[i]+=(a+((ch[k+1]??a)-a)*(t-k))/buffer.numberOfChannels
   }
  }
  let peak=.001;
  for(const a of samples)peak=Math.max(peak,Math.abs(a));
  const gain=Math.min(3,.84/peak);
  for(let i=0;i<n;i++)samples[i]*=gain;
  return samples
 }
 async function ingest(blob,title,id){
  status('Preparing audio…');
  try{
   if(blob.size>24*1024*1024){status('Choose an audio file under 24 MB.');return}
   const buffer=await audio().decodeAudioData(await blob.arrayBuffer());
   if(id!==ticket)return;
   bridge.pause();clip={title,samples:decoded(buffer)};
   prefs.offset=0;changed();
   status(buffer.duration>maxSeconds?'Using the first minute of this recording.':'Press Play to hear the mix.')
  }catch{if(id===ticket)status('Could not open this clip. Try WAV, MP3 or AAC.')}
 }
 function pause(){
  silent();
  if(!mic)return;
  const m=mic;mic=null;clearInterval(m.count);clearTimeout(m.timeout);
  if(m.rec?.state==='recording')try{m.rec.stop()}catch{}
  m.stream?.getTracks().forEach(t=>t.stop());
  if(m.speed){m.speed.value=m.lastSpeed;m.speed.disabled=false}
  ui.stop.hidden=true;
  ui.record.disabled=false;ui.import.disabled=false;
  status(m.started?'Finishing narration…':'Recording cancelled.')
 }
 async function record(){
  if(mic)return;
  bridge.pause();
  const m=mic={id:++ticket};
  ui.stop.hidden=false;ui.stop.textContent='Cancel microphone request';
  ui.record.disabled=true;ui.import.disabled=true;
  try{
   const input=await navigator.mediaDevices.getUserMedia({audio:true});
   if(mic!==m){input.getTracks().forEach(t=>t.stop());return}
   m.stream=input;m.rec=new MediaRecorder(input);
   const parts=[];
   m.rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   m.rec.onstop=()=>{
    if(mic===m)bridge.pause();
    if(m.id===ticket&&parts.length)ingest(new Blob(parts,{type:m.rec.mimeType}),'Voiceover',m.id);
    else if(m.id===ticket)status('No audio recorded.')
   };
   m.rec.onerror=()=>{if(mic===m){++ticket;bridge.pause();status('Recording stopped. Try importing audio.')}};
   m.speed=document.getElementById('csSpeed');m.lastSpeed=m.speed.value;
   m.speed.value='1';m.speed.disabled=true;
   bridge.seek(0);
   let n=3;
   const start=()=>{
    if(mic!==m)return;
    if(n){ui.stop.textContent='Cancel · Recording in '+n--;return}
    clearInterval(m.count);ui.stop.textContent='Stop recording';
    try{
     m.rec.start();m.started=true;
     m.timeout=setTimeout(()=>{if(mic===m)bridge.pause()},duration(bridge.duration())*1000);
     bridge.play()
    }catch{pause();status('Recording unavailable. Try importing audio.')}
   };
   start();m.count=setInterval(start,1000)
  }catch{
   if(mic===m){pause();status('Microphone unavailable. Try importing audio.')}
  }
 }
 function changed(){
  cache=null;refresh();bridge.change?.(settings())
 }
 function refresh(){
  if(!ui.score)return;
  ui.score.value=prefs.score;
  const sec=duration(bridge.duration());
  if(clip&&prefs.offset>=sec){prefs.offset=Math.round((sec-.1)*10)/10;cache=null}
  for(const key of ['music','voice','offset']){
   const slider=ui[key],end=key==='offset'?Math.max(.1,sec-.1):100;
   slider.max=end;slider.value=Math.min(prefs[key],end);
   slider.style.setProperty('--pos',slider.value/end*100+'%');
   ui[key+'Level'].textContent=key==='offset'?prefs.offset.toFixed(1)+' s':prefs[key]+'%'
  }
  ui.bed.hidden=prefs.score==='none';ui.clip.hidden=!clip;
  ui.fileInfo.textContent=clip?clip.title+' · '+(clip.samples.length/rate).toFixed(1)+' s':'';
  ui.wav.disabled=!enabled()
 }
 function load(film){
  ++ticket;pause();prefs=clean(film?.sound);clip=score=cache=null;refresh();status('')
 }
 function exit(){load(null)}
 // Restore levels and score after Undo while any narration in memory stays.
 function apply(value){prefs=clean(value);cache=null;refresh()}
 function wavBlob(sec){const pcm=mix(sec);return pcm?wav(pcm):null}
 function mount(connection){
  bridge=connection;
  const panel=document.getElementById('csSound');if(!panel)return;
  panel.innerHTML=`
   <div class="cs-label">Soundtrack</div>
   <select data-audio="score" aria-label="Music score">
    <option value="none">No music</option>
    <option value="dawn">First light · ambient</option>
    <option value="orbit">Orbital tide · pulse</option>
   </select>
   <div data-audio="bed">
    <label for="gaiaMusic">Music <output data-audio="musicLevel"></output></label>
    <input type="range" min="0" max="100" id="gaiaMusic" data-audio="music">
   </div>
   <div class="cs-label">Narration</div>
   <div class="gaia-track">
    <button type="button" data-audio="import">Add audio</button>
    <button type="button" data-audio="record">Record voice</button>
   </div>
   <input data-audio="file" type="file" hidden accept="audio/*,.m4a,.wav,.mp3">
   <div data-audio="clip">
    <p data-audio="fileInfo"></p>
    <label for="gaiaVoice">Volume <output data-audio="voiceLevel"></output></label>
    <input type="range" min="0" max="100" id="gaiaVoice" data-audio="voice">
    <label for="gaiaOffset">Start <output data-audio="offsetLevel"></output></label>
    <input type="range" min="0" step="0.1" id="gaiaOffset" data-audio="offset">
    <button class="cs-wide" type="button" data-audio="remove">Remove voice track</button>
   </div>
   <p data-audio="status" role="status"></p>
   <p data-audio="help">Choose a clip up to 24 MB, or narrate from the beginning after a three-second countdown. Audio ends with the film.</p>
   <p>Voice stays in this tab and clears when you change films or leave Studio. Save the WAV mix to keep a copy. Projects and links include only music and level settings.</p>
   <button class="cs-wide" type="button" data-audio="wav">Download mix · WAV</button>`;
  for(const node of panel.querySelectorAll('[data-audio]'))ui[node.dataset.audio]=node;
  ui.stop=document.createElement('button');ui.stop.type='button';ui.stop.id='gaiaStopVoice';
  ui.stop.hidden=true;ui.stop.setAttribute('aria-live','polite');
  ui.stop.onclick=()=>bridge.pause();document.body.append(ui.stop);
  ui.record.hidden=!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
  if(ui.record.hidden)ui.help.textContent='Choose a clip up to 24 MB. Audio ends with the film.';
  ui.file.onchange=()=>{
   const file=ui.file.files[0];ui.file.value='';
   if(file){bridge.pause();ingest(file,file.name,++ticket)}
  };
  ui.import.onclick=()=>ui.file.click();ui.record.onclick=record;
  ui.remove.onclick=()=>{bridge.pause();++ticket;clip=null;changed();status('Voice removed.')};
  ui.wav.onclick=download;
  ui.score.onchange=()=>{bridge.pause();prefs.score=ui.score.value;changed()};
  for(const key of ['music','voice','offset']){
   ui[key].oninput=()=>{bridge.pause();prefs[key]=+ui[key].value;cache=null;refresh()};
   ui[key].onchange=changed
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide',pause);refresh()
 }
 return {mount,load,settings,enabled,mix,wavBlob,apply,stream,play,pause,sync,exit,refresh}
})();
