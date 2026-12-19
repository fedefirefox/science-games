'use strict';
function surface(el){
 const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
 if(!w||!h)return null;
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}
 const g=el.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 g.lineWidth=1;g.font='12px Segoe UI, sans-serif';
 const text=(t,x,y,align='center',color='#aabbd3')=>{g.textAlign=align;g.fillStyle=color;g.fillText(t,x,y)};
 const line=(x,y,X,Y,c='#263349')=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.stroke()};
 const vertical=(t,x,y)=>{g.save();g.translate(x,y);g.rotate(-Math.PI/2);text(t,0,0);g.restore()};
 return {g,w,h,text,line,vertical};
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const colors=[[16,25,49],[54,73,162],[0,171,196],[134,239,223],[255,232,168]];
function raster(width,height,get){
 const el=document.createElement('canvas');el.width=width;el.height=height;
 const g=el.getContext('2d'),im=g.createImageData(width,height),d=im.data;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  let v=clamp(get(x/(width-1),y/(height-1)),0,1)*3.999999,i=v|0,k=4*(y*width+x);
  for(let c=0;c<3;c++)d[k+c]=colors[i][c]+(v-i)*(colors[i+1][c]-colors[i][c]);
  d[k+3]=255
 }
 g.putImageData(im,0,0);return el;
}
let mapKey='',fieldImage,selectedTime=0;
function fieldMap(){
 const canvas=$('map'),cv=surface(canvas);if(!cv)return;
 const {g,w,h,text,line,vertical}=cv,L=48,R=w-20,B=h-41,T=10,W=R-L,H=B-T;
 const max=M.field(s.k,s.sigma,M.peakU)*M.au;
 const wide=s.c===2&&!s.zoom, extent=2*(wide?M.long:s.w),unit=extent>1000?1000:1;
 const limit=s.fixedScale||max, key=[s.c,s.w,s.zoom,max/limit].join();
 if(key!==mapKey){
   const a=wide?1501:521,b=151;
   const temporal=Array.from({length:a},(_,i)=>M.waveform((2*i/(a-1)-1)*extent,s.c,s.w));
   const spatial=Array.from({length:b},(_,i)=>M.radial((1-i/(b-1))*6)/M.radial(M.peakU));
   fieldImage=raster(a,b,(x,y)=>temporal[Math.round(x*(a-1))]*spatial[Math.round(y*(b-1))]*max/limit);mapKey=key;
 }
 g.drawImage(fieldImage,L,T,W,H);
 for(let i=0;i<=6;i+=H<135?2:1){const y=B-i*H/6;text(i,L-9,y+4,'right');line(L,y,R,y,'#afcff920')}
 const ux=unit===1?'as':'fs';
 for(let j=-2;j<=2;j++){
  const x=L+(j+2)*W/4;text(fmt(extent*j/(2*unit),3),x,B+17);line(x,T,x,B,'#afcff91c')
 }
 text('Time ('+ux+')',(L+R)/2,h-4);vertical('Radius  r / σᵣ',13,(B+T)/2);
 const a=L+(selectedTime+1)*W/2,b=B-s.u*H/6;
 g.setLineDash([5,4]);line(L,b,R,b,'#ffffffbf');line(a,T,a,B,'#ffffffaf');g.setLineDash([]);
 g.beginPath();g.arc(a,b,4.5,0,Math.PI*2);g.fillStyle='#07131d';g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke();
 canvas.pick=ev=>{
  const r=canvas.getBoundingClientRect();
  selectedTime=clamp(2*(ev.clientX-r.left-L)/W-1,-1,1);setOffset(clamp(6*(B-ev.clientY+r.top)/H,0,6));
 };
 set('fieldMax',fmt(limit,3)+' GV/m');
 set('probe','<span>'+fmt(s.u,3)+' σᵣ · '+fmt(selectedTime*extent/unit,3)+' '+ux+' · <b>'+fmt(s.e*M.au*M.waveform(selectedTime*extent,s.c,s.w),4)+' GV/m</b></span><button class="link" id="centerProbe">Peak time</button><button class="link" id="scaleLock">'+(s.fixedScale?'Auto scale':'Lock scale')+'</button>');
 $('scaleLock').onclick=()=>{s.fixedScale=s.fixedScale?0:max;schedule()};
 $('centerProbe').onclick=()=>{selectedTime=0;schedule()};
}
function movies(){
 const canvas=$('wave'),wrap=canvas.closest('.viewer');
 let core=true,allBound=false,sim,shot,map,idx=0,running=false,speed=1,range=80,loop=true,linearMap=false,mapPeak=1,traceMax=.8,log=false,real=false,clock=0,raf=0;
 function build(){
  const frames=sim.frames,n=frames[0].length/2;
  // Uniform physical time in the position–time image, including mixed pulses.
  const lut=[];let k=0;
  for(let j=0;j<801;j++){
    const t=sim.times[0]+j*(sim.times.at(-1)-sim.times[0])/800;
    while(k<frames.length-1&&sim.times[k+1]<=t)k++;
    lut.push(k)
  }
  // For the linear map, keep a single scale for both sides and all times.
  // Clip the bound core so the much fainter outgoing density is legible.
  mapPeak=1e-12;
  if(linearMap)for(const a of frames){
   for(let j=0;j<n;j++){
    const x=Math.abs((2*j/(n-1)-1)*sim.rad);
    if(x>=Math.min(20,range/2)&&x<=range)mapPeak=Math.max(mapPeak,a[2*j]**2+a[2*j+1]**2);
   }
  }
  map=raster(range===280?2241:641,801,(x,y)=>{
   const a=frames[lut[Math.round(y*800)]],j=2*Math.round((.5+(x-.5)*range/sim.rad)*(n-1));
   const rho=a[j]**2+a[j+1]**2;
   return linearMap?rho/mapPeak:(Math.log10(1e-14+rho)+8)/8;
  })
 }
 function paint(){
  if(!sim)return;
  const cv=surface(canvas);if(!cv)return;
  const {g,w,h,text,line,vertical}=cv,stack=w<570,L=stack?52:61,R=w-18,W=R-L;
  const T=31,B=Math.round(stack?h*.255:h*.41),U=stack?2*B+110:B+75,D=h-39,H=D-U;
  const endX=stack?R:Math.floor(w*.52),traceWidth=endX-L;
  const traceRange=range===280?280:core?12:80;
  const A=stack?L:endX+74,Z=R,top=stack?B+76:T,bottom=stack?2*B+45:B;
  const a=sim.frames[idx],time=sim.times[idx],t0=sim.times[0],t1=sim.times.at(-1);
  const lo=real?-1:log?-8:0,hi=real?1:log?0:traceMax;
  const yy=y=>B-(y-lo)*(B-T)/(hi-lo);
  const field=time>sim.projectionTime?0:shot.e*M.au*M.waveform(time,shot.c,shot.w);
  text('E(t)  '+fmt(field,3)+' GV/m',L,15,'left','#d6e6ff');
  if(range===280&&traceWidth>414)text('CAP  W(x) = 0–2 a.u.',(L+endX)/2,15,'center','#ffcb87');
  if(real){text('Re ψ',endX-50,15,'right','#59e8ff');text('Im ψ',endX,15,'right','#ffb26e')}
  else text(log?'Log |ψ|²':'Linear |ψ|²',endX,15,'right','#5de0fb');
  for(let i=0;i<=4;i++){
   let y=lo+(hi-lo)*i/4;
   line(L,yy(y),endX,yy(y));text(!real&&log?(y?'10'+Charts.sup(y):'1'):fmt(y,3),L-7,yy(y)+4,'right')
  }
  vertical(real?'ψ (a.u.)':'|ψ|² (a.u.)',12,(B+T)/2);
  g.drawImage(map,L,U,W,H);
  const X=x=>L+W*(.5+x/(2*range));
  const ticks=range===280?[-280,-200,0,200,280]:[-range,-range/2,0,range/2,range];
  for(const v of ticks){
   const x=X(v),xt=L+(x-L)*traceWidth/W;
   line(xt,T,xt,B);line(x,U,x,D,'#9cc4ea27');
   if(traceWidth>265||Math.abs(v)!==200)text(Math.round(v*traceRange/range),xt,B+15);
   text(v,x,D+16,range===280&&w<360&&Math.abs(v)===280?(v<0?'right':'left'):'center')
  }
  text('x (a.u.)',(L+endX)/2,B+31);
  if(range===280){
   for(const side of [-1,1]){
    const x=L+traceWidth*(.5+side*200/560),edge=side===1?endX:L,mid=(x+edge)/2;
    const mapX=X(side*200),mapEdge=X(side*280);
    g.fillStyle='#ffae491a';g.fillRect(x,T,edge-x,B-T);g.fillRect(mapX,U,mapEdge-mapX,H);
    g.setLineDash([4,4]);line(x,T,x,B,'#ffc77fa6');line(mapX,U,mapX,D,'#ffc77fa6');g.setLineDash([]);
    // The amber curve is W(x) / 2 a.u. on an independent linear scale.
    g.beginPath();
    for(let j=0;j<=48;j++){
     const u=j/48;g.lineTo(x+(edge-x)*u,B-u**4*(B-T));
    }
    g.strokeStyle='#ffbf6c';g.lineWidth=1.3;g.stroke();g.lineWidth=1;
    text('CAP',mid,T+16,'center','#ffcb87');
   }
  }
  if(range===80){
   g.setLineDash([3,4]);
   for(const sign of [-1,1]){
    const x=X(sign*sim.detector);
    line(x,U,x,D,sign<0?'#7cdeff7d':'#c7a5ff7d');
   }
   g.setLineDash([]);
  }
  text('Position x (a.u.)',(L+R)/2,h-3);
  text(linearMap?'Linear |ψ|² · clipped core':'Position–time map',L,U-12,'left','#d6e6ff');
  text(linearMap?'max '+mapPeak.toExponential(1):'log₁₀ |ψ|²',R,U-12,'right');
  if(w>420){
   const gradient=g.createLinearGradient(R-156,0,R-94,0);
   colors.forEach((rgb,i)=>gradient.addColorStop(i/4,'rgb('+rgb.join(',')+')'));
   g.fillStyle=gradient;g.fillRect(R-156,U-20,62,7);
   text(linearMap?'0':'−8',R-161,U-12,'right');if(!linearMap)text('0',R-90,U-12,'left')
  }
  vertical('Time (fs)',12,(U+D)/2);
  for(let i=0;i<=4;i++){const u=i/4,y=U+H*u;text(fmt((t0+(t1-t0)*u)/1000,2),L-6,y+4,'right')}
  const y=U+H*(time-t0)/(t1-t0);
  line(L,y,R,y,'#fafcff');g.fillStyle='white';g.fillRect(L-3,y-2,4,4);
  g.save();g.beginPath();g.rect(L,T,traceWidth,B-T);g.clip();
  const count=a.length/2;
  for(let part=0;part<=(real?1:0);part++){
   g.beginPath();
   const color=part?'#ffb26e':'#58e2ff';
   for(let j=0;j<count;j++){
    const v=real?a[2*j+part]:a[2*j]**2+a[2*j+1]**2;
    const x=L+traceWidth*(.5+(j/(count-1)-.5)*sim.rad/traceRange);
    const y=yy(!real&&log?Math.max(-8,Math.log10(v+1e-14)):v);
    if(!j)g.moveTo(x,y);else g.lineTo(x,y);
   }
   g.strokeStyle=color;g.lineWidth=1.9;g.stroke();
   if(!real){g.lineTo(endX,B);g.lineTo(L,B);g.closePath();let grad=g.createLinearGradient(0,T,0,B);grad.addColorStop(0,'#3dd6ff70');grad.addColorStop(1,'#47ddff05');g.fillStyle=grad;g.fill()}
  }
  g.restore();
  // The horizontal axis here is physical time, also used vertically below.
  const series=allBound?sim.dipole:sim.pairDipole;
  const extremum=series.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  const pow=10**Math.floor(Math.log10(Math.max(.0001,extremum)));
  const span=Math.max(.0001,Math.ceil(extremum*1.05/pow)*pow);
  const Xd=t=>A+(Z-A)*(t-t0)/(t1-t0),Yd=v=>(bottom+top)/2-(bottom-top)*.5*v/span;
  text(allBound?'Bound dipole':'1g–2u dipole',A,top-16,'left','#f6c583');
  text((Math.abs(series[idx])<1e-8?'0':fmt(series[idx],3))+' a.u.',Z,top-16,'right','#ffbf70');
  for(let j=-1;j<=1;j++){
   const row=Yd(j*span);line(A,row,Z,row,j===0?'#546077':'#263349');
   text(fmt(j*span,2),A-7,row+4,'right');
  }
  const marks=Z-A<292?2:4;
  for(let j=0;j<=marks;j++){
   const t=t0+j*(t1-t0)/marks,xx=Xd(t);line(xx,top,xx,bottom);
   text(fmt(t/1000,3),xx,bottom+15);
  }
  text('Time (fs)',(A+Z)/2,bottom+31);
  const cx=Xd(time),cy=Yd(series[idx]);
  g.beginPath();
  for(let j=0;j<series.length;j++)g.lineTo(Xd(sim.times[j]),Yd(series[j]));
  g.lineWidth=1.5;g.strokeStyle='#9c7954';g.stroke();
  g.beginPath();
  for(let j=0;j<=idx;j++)g.lineTo(Xd(sim.times[j]),Yd(series[j]));
  g.lineWidth=1.9;g.strokeStyle='#ffc174';g.stroke();g.lineWidth=1;
  line(cx,top,cx,bottom,'#ffdfaaa0');
  g.beginPath();g.arc(cx,cy,3.6,0,Math.PI*2);g.fillStyle='#ffe6af';g.fill();
  const [minus,plus]=sim.flux[idx],total=minus+plus;
  const share=v=>v/total<.00005?'&lt;0.005%':v/total>.99995?'&gt;99.995%':(100*v/total).toFixed(2)+'%';
  set('sides',total<1e-9?'Awaiting outflow':Math.min(minus,plus)<-1e-12?'Net inward flow on one side':
   '<strong>← −x '+share(minus)+'</strong><strong>'+share(plus)+' +x →</strong>');
  set('capLoss',sim.loss[idx]<1e-9?'≈ 0%':pct(sim.loss[idx]));
  set('stamp',(time/1000).toFixed(3)+' fs');slider('seek',idx,0,sim.frames.length-1);
  $('seek').setAttribute('aria-valuetext',$('stamp').textContent);
  canvas.pick=ev=>{
   const r=canvas.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;
   if(y>=top-6&&y<=bottom+8&&x>=A-8)seekTime(t0+(t1-t0)*clamp((x-A)/(Z-A),0,1));
   else if(y>=U-6)seekTime(t0+(t1-t0)*clamp((y-U)/H,0,1));
  };
 }
 function seekTime(t){let n=sim.times.findIndex(x=>x>=t);if(n===-1)n=sim.times.length-1;if(n>0&&t-sim.times[n-1]<sim.times[n]-t)n--;seek(n)}
 function seek(n){stop();idx=n;paint()}
 function stop(){running=false;cancelAnimationFrame(raf);iconButton('play','play','Play movie')}
 function start(){
   if(!sim)return;
   stop();if(idx===sim.frames.length-1)idx=0;running=true;iconButton('play','pause','Pause movie');
   clock=performance.now();
   function tick(t){
    const steps=Math.floor((t-clock)*.001*speed*sim.frames.length/11);
    if(steps>0){
     clock+=steps*11000/(speed*sim.frames.length);
     idx=idx===sim.frames.length-1?0:Math.min(sim.frames.length-1,idx+steps);paint();
     if(idx===sim.frames.length-1){if(!loop){stop();return}clock=t+1350}
    }
    raf=requestAnimationFrame(tick);
   }
   paint();raf=requestAnimationFrame(tick);
 }
 $('seek').oninput=ev=>seek(+ev.target.value);
 $('play').onclick=()=>running?stop():start();
 $('rewind').onclick=()=>{idx=0;start()};
 $('speed').onclick=()=>{speed=({1:2,2:.25,.25:.5,.5:1})[speed];set('speed',speed+'×');clock=performance.now()};
 $('dipoleMode').onclick=()=>{
  allBound=!allBound;
  set('dipoleMode',allBound?'Dipole · All bound':'Dipole · 1g–2u');
  paint()
 };
 $('loop').onclick=()=>{loop=!loop;pressed($('loop'),loop);if(!loop&&idx===sim.frames.length-1)stop()};
 $('linearMap').onclick=()=>{linearMap=!linearMap;set('linearMap',linearMap?'Use log map':'Use linear map');build();paint()};
 $('fluxHelp').onclick=()=>{
  stop();
  const [l,r]=sim.flux[idx];
  show('Direction and absorption',
   '<p>At '+$('stamp').textContent+', the signed outward flux integrated from the start of propagation is '+l.toExponential(4)+' at −'+sim.detector.toFixed(2)+' a.u. and '+r.toExponential(4)+' at +'+sim.detector.toFixed(2)+' a.u.</p>'+
   '<p>The two shares use the sum of these currents integrated over time. They include any bound tails crossing the surfaces and can change as density returns. They do not measure asymptotic photoelectron yields.</p>'+
   '<p>The electron feels a force −E(t). A one-sign field biases the direction of escape. Weak emission can still appear on both sides. Linear map uses one scale on both sides, clipping the central peak at the largest density for |x| ≥ '+Math.min(range/2,20)+' a.u. within the view.</p>'+
   '<h3>Complex absorbing potential</h3><p>Full box + CAP shows the absorbing region in amber. The line traces W(x) on a separate linear scale from 0 to 2 a.u. The Hamiltonian includes −iW(x), with W = 2 [max(0, |x| − 200) / 80]⁴ in atomic units.</p>'+
   '<p>CAP loss is 1 − ‖ψ(t)‖². The ionization result uses 1 − Σ |⟨n|ψ(T)⟩|² at T = '+(sim.projectionTime/1000).toFixed(4)+' fs, including continuum density still inside the box. The movie and the projection can end at different times.</p>');
 };
 $('atPeak').onclick=()=>seekTime(0);
 function setRange(value){
  range=value;
  set('zoomX',range===12?'Map ±80':'Map ±12');
  $('coreZoom').hidden=range===280;
  set('capView',range===280?'Hide CAP · ±80':'Full box + CAP');
  build();paint()
 }
 $('coreZoom').onclick=()=>{
  core=!core;
  set('coreZoom',core?'1D ±80':'1D ±12');paint()
 };
 $('zoomX').onclick=()=>setRange(range===12?80:12);
 $('capView').onclick=()=>setRange(range===280?80:280);
 $('logY').onclick=()=>{log=!log;set('logY',log?'Use linear trace':'Use log trace');paint()};
 for(const id of ['complexMode','densityMode'])$(id).onclick=()=>{real=id==='complexMode';pressed($('complexMode'),real);pressed($('densityMode'),!real);$('logY').hidden=real;paint()};
 pressed($('densityMode'),true);pressed($('complexMode'),false);
 $('expand').onclick=()=>{wrap.classList.toggle('wide');iconButton('expand',wrap.classList.contains('wide')?'small':'full',wrap.classList.contains('wide')?'Exit expanded movie':'Expand movie')};
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape')wrap.classList.remove('wide')});
 $('saveFrame').onclick=()=>{
  const pg=document.createElement('canvas');pg.width=canvas.width;pg.height=canvas.height+60;
  const g=pg.getContext('2d');g.fillStyle='#0e1521';g.fillRect(0,0,pg.width,pg.height);g.drawImage(canvas,0,60);
  g.font='16px sans-serif';g.fillStyle='#c8d6ee';g.fillText(names[shot.c]+'    '+duration(shot.c,shot.w)+'    '+fmt(shot.e)+' a.u.    '+$('stamp').textContent,12,33,pg.width-24);
  const a=document.createElement('a');a.href=pg.toDataURL();a.download='BeamLab-frame-'+idx+'.png';a.click()
 };
 new ResizeObserver(paint).observe(canvas);
 return {load(data,s){
  sim=data;shot=s;idx=0;
  // Fixed linear scale through the whole movie. Keep trace and map independent.
  let peak=0;
  for(const a of sim.frames)for(let j=0;j<a.length;j+=2)peak=Math.max(peak,a[j]**2+a[j+1]**2);
  traceMax=Math.max(.8,Math.ceil(peak*5)/5);
  set('atSurface','±'+sim.detector.toFixed(1)+' a.u.');build()
 },start,stop,paint};
}

