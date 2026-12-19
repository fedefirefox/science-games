'use strict';
// A quiet 16-bar lounge loop. Schedule against the audio clock so a busy
// frame or a long TDSE shot does not change tempo.
function soundtrack(button){
 let ctx,music,fx,noise,timer,tick=0,next=0,muted=false,fan;
 const beat=60/91,barChords=[
  [50,57,60,64,65],[43,55,59,62,65],[48,55,59,62,64],[45,55,58,61,64],
  [50,53,57,60,64],[43,53,57,59,64],[48,52,55,59,62],[48,52,55,58,62],
  [41,52,55,57,60],[46,53,56,60,62],[40,50,55,59,62],[45,52,55,58,61],
  [38,53,57,60,64],[43,53,57,59,62],[48,52,55,57,62],[45,52,55,58,61]
 ];
 const lead=[[69,,72,76,,,74,],[71,,,69,,67],[64,,67,,,71,74],[,,73,,70,,69],
  [65,,69,72,,,76],[,,74,71,,,69],[67,,,,64,,62],[,64,67,,70],
  [69,,,72,,76,79],[77,,74,,,72],[71,,67,64,,,67],[69,,,73,,70],
  [72,,69,,65,,,64],[62,,,65,67,,71],[72,,,,,67,64],[61,,64,,,67,70]];
 function bus(volume,target){
  const gain=ctx.createGain();gain.gain.value=volume;gain.connect(target||ctx.destination);return gain;
 }
 function note(output,at,midi,duration,level,type='sine',attack=.012){
  const osc=ctx.createOscillator(),g=bus(0,output);
  osc.type=type;osc.frequency.value=440*2**((midi-69)/12);
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+attack);
  g.gain.exponentialRampToValueAtTime(.00001,at+duration);
  osc.connect(g);osc.start(at);osc.stop(at+duration+.02);
 }
 function brush(at,accent){
  const src=ctx.createBufferSource(),g=bus(0,music);
  src.buffer=noise;src.connect(g);g.gain.setValueAtTime(accent?.047:.018,at);
  g.gain.exponentialRampToValueAtTime(.00001,at+(accent?.17:.09));src.start(at);
 }
 function schedule(){
  if(!ctx||muted||ctx.state!=='running')return;
  if(next<ctx.currentTime)next=ctx.currentTime+.035;
  while(next<ctx.currentTime+.32){
   const bar=Math.floor(tick/8)%16,k=tick%8,[root,...chord]=barChords[bar];
   if(k===0||k===4){
    const bass=(root>44?root-12:root)+(k===4?7:0);
    note(music,next,bass,beat*2.2,.29,'sine',.024);
    note(music,next,bass+12,beat*.6,.048);
   }
   if(k===0||k===3||k===6)chord.forEach((p,j)=>{
    note(music,next+.009*j,p,beat*(k===0?4:2),k===0?.087:.056);
    note(music,next+.009*j,p+12,beat*.56,.012);
   });
   const melody=lead[bar][k];
   if(melody){
    note(music,next,melody,beat*2,.105,'triangle',.026);
    note(music,next,melody+12,.27,.024);
    note(music,next+beat*.72,melody,.48,.019);
   }
   brush(next,k===2||k===6);
   tick++;next+=beat*(k%2?.44:.56);
  }
 }
 function label(){
  iconButton(button.id,muted?'mute':'sound',muted?'Enable music and sounds':'Mute music and sounds');
  button.setAttribute('aria-pressed',String(!muted));
 }
 function enable(){
  if(muted||!window.AudioContext)return;
  if(!ctx){
   ctx=new AudioContext();
   music=bus(.19);fx=bus(.67);
   noise=ctx.createBuffer(1,Math.ceil(.19*ctx.sampleRate),ctx.sampleRate);
   const samples=noise.getChannelData(0);
   let last=0;
   for(let j=0;j<samples.length;j++){
    const u=Math.random()-.5;samples[j]=u-last;last=u;
   }
   next=ctx.currentTime+.06;timer=setInterval(schedule,110);
  }
  if(ctx.state!=='running')ctx.resume().then(schedule).catch(()=>{});
  else schedule();
 }
 function gesture(ev){
  if(!ev.isTrusted||button.contains(ev.target)||ev.altKey||ev.ctrlKey||ev.metaKey)return;
  enable();
  if(ctx&&ctx.state==='running'){
   window.removeEventListener('pointerdown',gesture);
   window.removeEventListener('keydown',gesture);
  }
 }
 window.addEventListener('pointerdown',gesture);
 window.addEventListener('keydown',gesture);
 button.onclick=()=>{
  muted=!muted;label();
  if(muted){if(ctx)ctx.suspend()}else enable();
 };
 function sweep(a,b,seconds,vol=.05){
  if(muted||!ctx)return;
  const now=ctx.currentTime,o=ctx.createOscillator(),g=bus(0,fx);
  o.frequency.setValueAtTime(a,now);o.frequency.exponentialRampToValueAtTime(b,now+seconds);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.04);
  g.gain.exponentialRampToValueAtTime(.0001,now+seconds);
  o.connect(g);o.start();o.stop(now+seconds);
 }
 function victory(){
  if(muted||!ctx)return;
  const t=ctx.currentTime+.04;
  fan=bus(.45);
  music.gain.setTargetAtTime(.017,t,.055);
  [60,64,67,72,76,79,84,83,81,79,76,84].forEach((n,i)=>{
   const at=t+[0,.13,.26,.39,.56,.73,.94,1.3,1.48,1.67,1.86,2.12][i];
   note(fan,at,n,i===11?1.75:.75,.26,'triangle');
   note(fan,at,n+12,.49,.045);
  });
  for(const [offset,chord] of [[0,[48,55,64]],[.94,[41,60,69]],[1.67,[43,59,65]],[2.12,[48,55,60,64,67,72]]])
   for(const n of chord)note(fan,t+offset,n,1.85,.115);
 }
 function resume(){
  if(!ctx)return;
  if(fan){fan.gain.setTargetAtTime(0,ctx.currentTime,.045);fan=null}
  music.gain.setTargetAtTime(.19,ctx.currentTime,.19);
 }
 label();return {sweep,victory,resume};
}
function celebrate(share,done){
 const dialog=$('victory');
 set('excitedShare',pct(share));
 const timer=setTimeout(()=>dialog.close(),4400);
 $('continueShot').onclick=()=>dialog.close();
 dialog.onclose=()=>{
  clearTimeout(timer);
  score.resume();done();
 };
 dialog.showModal();score.victory();
}
