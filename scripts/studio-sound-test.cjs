// Exercise the actual soundtrack mixer and voiceover controls. All input is
// generated in RAM. This harness never reaches a device microphone.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../dist/explorer/studio-sound.js'),'utf8');
const rate=48000,ui={},stub=()=>({style:{setProperty(){}},setAttribute(){},click(){return this.onclick?.()},remove(){}});
const speed={value:'1.5'},panel={querySelectorAll(){
 return Array.from(this.innerHTML.matchAll(/data-audio="(\w+)"/g),([,audio])=>ui[audio]={...stub(),dataset:{audio}})
}};
const document={getElementById:id=>id==='csSound'?panel:speed,body:{append(node){if(node.id==='gaiaStopVoice')ui.stop=node}},
 createElement:stub,addEventListener(){}};
let c,playCount=0,micCount=0,stopped=0,timer,recorded=0;
const fakeTrack=()=>({stopped:false,stop(){this.stopped=true;stopped++}});
const fakeSource=()=>({
 playbackRate:{},connect(out){this.dst=out},disconnect(){this.disconnected=true},
 start(time,start){c.last=this;this.startAt=start;playCount++},stop(){this.stopped=true}
});
class Context {
 constructor(){c=this;this.currentTime=7;this.state='running';this.destination={}}
 createBuffer(ch,n,hz){assert.equal(ch,1);assert.equal(hz,rate);return {getChannelData:()=>new Float32Array(n)}}
 createBufferSource(){return fakeSource()}
 async resume(){}
 createMediaStreamDestination(){
  const track=fakeTrack();return {stream:{getAudioTracks:()=>[track]},disconnect(){}}
 }
 async decodeAudioData(){
  const data=Float32Array.from({length:24000},(_,i)=>Math.sin(i/20)/2);
  return {duration:1,numberOfChannels:2,sampleRate:24000,getChannelData:i=>i?data:new Float32Array(data.length)}
 }
}
class Recorder {
 constructor(){this.state='inactive'}
 start(){recorded++;this.state='recording'}
 stop(){this.state='inactive';this.ondataavailable({data:new Blob(['stub'])});this.onstop()}
}
const navigator={mediaDevices:{async getUserMedia(options){micCount++;assert.deepEqual(options,{audio:true});
 const t=fakeTrack();return {getTracks:()=>[t]}}}};
const window={AudioContext:Context,addEventListener(){},MediaRecorder:Recorder};
let download;
const mockURL={createObjectURL:blob=>{download=blob;return 'blob:test'},revokeObjectURL(){}};
const sound=Function('document','window','navigator','MediaRecorder','setInterval','clearInterval','URL','setTimeout',
 code+';return StudioSound')(document,window,navigator,Recorder,fn=>{timer=fn;return 1},()=>{timer=null},mockURL,()=>{});
const settle=()=>new Promise(setImmediate);
async function verify(){
 let position=1,saved;
 const control={pause:sound.pause,play:()=>sound.play(position,6,1),seek:t=>{position=t},duration:()=>6,change:s=>{saved=s}};
 sound.mount(control);
 sound.load({});assert(!sound.enabled());assert.equal(sound.mix(6),null);
 sound.load({sound:{score:'bad',offset:100,voice:-1,music:1/0,extra:'x'}});
 assert.deepEqual(sound.settings(),{score:'none',voice:0,music:48,offset:60});
 let previous;
 for(const score of ['dawn','orbit']){
  sound.load({sound:{score,music:100}});
  const pcm=sound.mix(6);assert(pcm instanceof Float32Array);assert.equal(pcm.length,rate*6);
  assert.equal(pcm[0],0);assert.equal(pcm.at(-1),0);
  assert(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<1));assert(pcm.some(v=>Math.abs(v)>.15));
  if(previous)assert.notEqual(pcm[10240],previous[10240]);previous=pcm;
  sound.load({sound:{score,music:100}});assert.deepEqual(sound.mix(6),pcm);
  assert.equal(sound.mix(10).length,rate*10)
 }
 ui.wav.click();const blob=download,dv=new DataView(await blob.arrayBuffer());
 assert.equal(blob.type,'audio/wav');assert.equal(blob.size,44+rate*6*2);
 assert.equal(dv.getUint32(0),0x52494646);assert.equal(dv.getUint32(24,true),rate);
 assert.equal(dv.getUint16(22,true),1);assert.equal(dv.getUint16(34,true),16);
 assert.equal(dv.getUint32(40,true),previous.length*2);
 sound.play(.5,6,1);assert.equal(c.last.startAt,3);assert.equal(c.last.dst,c.destination);c.currentTime+=1;
 sound.sync(4/6,6,1);assert.equal(playCount,1);
 sound.sync(.1,6,1);assert.equal(playCount,2);assert(Math.abs(c.last.startAt-.6)<1e-8);
 sound.sync(.2,6,.5);assert.equal(c.last.playbackRate.value,.5);
 sound.pause();assert(c.last.disconnected&&c.last.stopped);
 const capture=await sound.stream(6);capture.start();assert.notEqual(c.last.dst,c.destination);
 capture.stop();assert(capture.track.stopped&&c.last.disconnected);
 sound.load({});
 const file=new Blob(['fake']);file.name='private.mp3';
 ui.file.files=[file];ui.file.onchange();await settle();assert(sound.enabled());
 ui.offset.value='1.5';ui.offset.oninput();ui.offset.onchange();
 assert.equal(saved.offset,1.5);assert(!JSON.stringify(saved).includes('private'));
 const pcm=sound.mix(6);assert(pcm.subarray(0,rate*1.5).every(v=>v===0));
 assert(pcm.subarray(rate*1.5,rate*2.5).some(v=>v>.4));assert(pcm.subarray(rate*2.5).every(v=>v===0));
 ui.score.value='dawn';ui.score.onchange();assert(sound.mix(6).every(v=>Math.abs(v)<=1));
 sound.load({});assert(!sound.enabled());assert.equal(micCount,0);
 await ui.record.click();assert.equal(micCount,1);assert.equal(position,0);assert.equal(speed.value,'1');
 assert.equal(recorded,0);timer();timer();timer();assert.equal(recorded,1);
 ui.stop.click();await settle();assert.equal(stopped,2);assert.equal(speed.value,'1.5');assert(sound.enabled());
 ui.remove.click();assert(!sound.enabled());
 const pending=ui.record.click();sound.exit();await pending;assert.equal(stopped,3);assert.equal(recorded,1);
 ui.file.onchange();sound.exit();await settle();assert(!sound.enabled());assert.equal(sound.mix(6),null);
 console.log('Studio scores, offline mix, offset, WAV, privacy, preview sync, isolated export track and simulated microphone cleanup passed.')
}
verify().catch(e=>{console.error(e);process.exitCode=1});
