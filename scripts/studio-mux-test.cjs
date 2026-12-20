// Browser-independent assertions run in CI. Opt in to native H.264/AAC
// interoperability tests with GAIA_TEST_FFMPEG=1 node scripts/studio-mux-test.cjs.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'..','dist',file),'utf8');
const cinema=Function(read('cinema.js')+';return Cinema')();
const mux=Function('AudioEncoder','AudioData',read('explorer/studio-mux.js')+';return StudioMux');
const rate=48000,unit=1024;
let blocks=0,closed=0,packets=[],lead,driver;
class Input{
 constructor(o){
  assert.equal(o.sampleRate,rate);assert.equal(o.numberOfFrames,unit);
  assert.equal(o.timestamp,Math.round(blocks++*unit*1e6/rate));
  assert.equal(o.data.length,unit);assert.equal(o.format,'f32-planar')
 }
 close(){closed++}
}
class Encoder{
 static async isConfigSupported(c){return {supported:c.codec==='mp4a.40.2'&&c.aac.format==='aac'&&c.numberOfChannels===1}}
 constructor({output}){this.output=output;this.encodeQueueSize=0;driver=this}
 configure(){blocks=closed=0}
 encode(){}
 async flush(){
  packets.forEach((p,i)=>this.output({
   byteLength:p.length,copyTo:dst=>dst.set(p),timestamp:Math.round((i*unit-lead)*1e6/rate)
  },i?{}:{decoderConfig:{description:Uint8Array.of(0x11,0x88).buffer}}))
 }
 close(){this.state='closed'}
}
const M=mux(Encoder,Input);
function movie(seconds,fps){
 return cinema.mp4({width:64,height:64,fps},Uint8Array.of(1,2),
  Array.from({length:seconds*fps},(_,i)=>({time:Math.round(i*1e6/fps),key:i%fps===0,data:Uint8Array.of(i%255,99)})))
}
function atoms(a){
 const found={};
 for(let pos=0;pos<a.length;){
  const size=a.readUInt32BE(pos),type=a.toString('ascii',pos+4,pos+8);
  assert(size>=8&&size+pos<=a.length);(found[type]??=[]).push(a.subarray(pos+8,pos+size));pos+=size
 }
 return found
}
const atom=(a,...path)=>path.reduce((b,key)=>atoms(b)[key][0],a);
async function test(seconds,fps,delay){
 const m=movie(seconds,fps),pcm=new Float32Array(seconds*rate);
 lead=delay;
 packets=Array.from({length:Math.ceil((pcm.length+lead)/unit)},(_,i)=>Uint8Array.of(i%255,42,73));
 const file=await M.add(m,pcm);
 assert.equal(file.type,'video/mp4');assert.equal(driver.state,'closed');
 assert.equal(blocks,Math.ceil(pcm.length/unit));assert.equal(blocks,closed);
 const out=Buffer.from(await file.arrayBuffer());
 assert.deepEqual(Object.keys(atoms(out)),['ftyp','moov','mdat']);
 const moov=atoms(atom(out,'moov')),v=moov.trak[0],a=moov.trak[1];
 assert.equal(moov.trak.length,2);assert.equal(moov.mvhd[0].readUInt32BE(moov.mvhd[0].length-4),3);
 assert.equal(atom(a,'edts','elst').readUInt32BE(8),fps*seconds);
 assert.equal(atom(a,'edts','elst').readUInt32BE(12),lead);
 assert.equal(atom(a,'mdia','mdhd').readUInt32BE(12),rate);
 assert.equal(atom(a,'mdia','hdlr').toString('ascii',8,12),'soun');
 const table=t=>atom(t,'mdia','minf','stbl');
 assert.equal(atom(table(a),'stsd').toString('ascii',12,16),'mp4a');
 assert.equal(atom(table(v),'stsd').toString('ascii',12,16),'avc1');
 const vOffsets=atom(table(v),'stco'),aOffsets=atom(table(a),'stco');
 for(let i=0;i<seconds;i++){
  const vStart=vOffsets.readUInt32BE(8+i*4),aStart=aOffsets.readUInt32BE(8+i*4);
  assert.equal(out[vStart],i*fps%255);assert.equal(out[vStart+1],99);assert.equal(aStart-vStart,2*fps);
  assert.equal(out[aStart],i?Math.ceil((i*rate+lead)/unit)%255:0);assert.equal(out[aStart+1],42)
 }
 assert.equal(out.at(-1),73)
}
function ffmpeg(args,input){
 const proc=require('node:child_process').spawnSync('ffmpeg',['-hide_banner','-loglevel','error',...args],{input});
 assert.equal(proc.status,0,proc.stderr?.toString()||proc.error?.message);
 assert.equal(proc.stderr.length,0,proc.stderr.toString());return proc.stdout
}
async function native(){
 const fps=24,seconds=2;
 const raw=ffmpeg(['-f','lavfi','-i','testsrc2=s=64x64:r=24:d=2','-c:v','libx264','-threads','1','-tune','zerolatency','-preset','ultrafast','-f','h264','pipe:1']);
 const nal=raw.toString('latin1').split(/\x00\x00\x00?\x01/).filter(Boolean).map(s=>Buffer.from(s,'latin1'));
 const sps=nal.find(n=>(n[0]&31)===7),pps=nal.find(n=>(n[0]&31)===8);
 const avcc=Buffer.from([1,...sps.subarray(1,4),255,225,0,sps.length,...sps,1,0,pps.length,...pps]);
 const video=nal.filter(n=>[1,5].includes(n[0]&31)).map((n,i)=>{
  const data=Buffer.alloc(n.length+4);data.writeUInt32BE(n.length);n.copy(data,4);
  return {data,key:(n[0]&31)===5,time:Math.round(i*1e6/fps)}
 });
 assert.equal(video.length,seconds*fps);
 const m=cinema.mp4({fps,width:64,height:64},avcc,video);
 const pcm=Float32Array.from({length:rate*seconds},(_,i)=>i<rate/2?0:.5*Math.sin(i*Math.PI*880/rate));
 const adts=ffmpeg(['-f','f32le','-ar','48000','-ac','1','-i','pipe:0','-c:a','aac','-b:a','96k','-f','adts','pipe:1'],Buffer.from(pcm.buffer));
 packets=[];lead=1024;
 for(let pos=0;pos<adts.length;){
  const length=(adts[pos+3]&3)*2048+adts[pos+4]*8+(adts[pos+5]>>5);
  assert(length>7);packets.push(adts.subarray(pos+7,pos+length));pos+=length
 }
 const out=Buffer.from(await (await M.add(m,pcm)).arrayBuffer());
 ffmpeg(['-xerror','-i','pipe:0','-map','0:v','-map','0:a','-f','null','-'],out);
 const audio=ffmpeg(['-i','pipe:0','-map','0:a','-f','f32le','pipe:1'],out);
 const decoded=new Float32Array(audio.buffer,audio.byteOffset,audio.length/4);
 const onset=decoded.findIndex(v=>Math.abs(v)>.15);
 assert(Math.abs(onset-rate/2)<32,'AAC onset differs from PCM by '+(onset-rate/2)+' samples');
 assert(Math.abs(decoded.length-pcm.length)<unit);
 console.log('FFmpeg decoded both tracks. Audio onset offset in samples:',onset-rate/2)
}
async function run(){
 assert.equal(await mux().canEncode(),false);
 assert.equal(await M.canEncode(),true);
 await test(6,24,0);await test(15,30,2112);await test(60,30,1024);
 const pcm=new Float32Array(rate*6),source=movie(6,24);
 await assert.rejects(M.add(source,new Float32Array(13)),/duration/);
 await assert.rejects(M.add(new Blob(['Not a movie']),pcm),/fixed-frame/);
 await assert.rejects(mux().add(source,pcm),/unavailable/);
 let poll=0;
 await assert.rejects(M.add(source,pcm,()=>{if(++poll>10)throw Error('cancelled')}),/cancelled/);
 assert.equal(driver.state,'closed');assert.equal(blocks,closed);
 packets=[];await assert.rejects(M.add(source,pcm),/incompatible/);
 if(process.env.GAIA_TEST_FFMPEG==='1')await native();
 console.log('Studio AAC track timing, interleaving, AVC preservation, fallback and cancellation passed.')
}
run().catch(e=>{console.error(e);process.exitCode=1});
