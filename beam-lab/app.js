'use strict';
const $=id=>document.getElementById(id);
const set=(id,value)=>$(id).innerHTML=value;
const pressed=(button,test)=>button.setAttribute('aria-pressed',String(test));
const fmt=(n,d=4)=>String(Number(n.toPrecision(d)));
const sci=(v,d=3)=>{
  if(!v)return '0';
  const [x,n]=v.toExponential(d-1).split('e');
  return x+' × 10'+Charts.sup(Number(n));
};
const pct=p=>p<1e-15?'≈ 0%':p<.0001?sci(100*p,2)+'%':p>.99995&&p<1?'≈ 100%':(100*p).toFixed(2)+'%';
const duration=(c,w)=>c===1?(w/1000).toFixed(2)+' fs':w+' as';
const stateLabel=i=>(i+1)+(i%2?'u':'g');
const sum=values=>values.reduce((a,b)=>a+b,0);
const s={beam:false,radius:false,isLog:true,comparison:false,zoom:false};
const curves={};
for(const c of [1,2,3])curves[c]=SCANS[c].map(([w,rows])=>({w,curve:M.curve(rows)}));
function slider(id,v,min,max){
 const el=$(id);
 if(min!==undefined){el.min=min;el.max=max}
 el.value=v;
 el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%');
}
function numberInput(id,n){
  const el=$(id);
  if(document.activeElement!==el)el.value=fmt(n,6);
}
const icons={
 clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',book:'M12 5Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 0v15',
 mute:'M3 9h4l5-4v14l-5-4H3zM17 10l5 5m0-5-5 5',sound:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
 full:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',small:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
 reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',pause:'M8 5v14m8-14v14',play:'M6 4v16l14-8z',
 cam:'M3 6h12v12H3zM15 10l6-3v10l-6-3',target:'M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 1v4m0 14v4M1 12h4m14 0h4',
 sliders:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M10 4a2 2 0 1 0 .01 0M16 10a2 2 0 1 0 .01 0M8 16a2 2 0 1 0 .01 0',
 launch:'M13 2 4 14h7l-1 8 10-13h-8z',paper:'M5 2h10l4 4v16H5zM14 2v5h5M8 11h8M8 15h8M8 18h5',
 download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',home:'M12 3a9 9 0 1 0 .01 0M12 6l-3 9 9-3z',
 drag:'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6M12 7v4'
};
const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
function iconButton(id,name,label){set(id,icon(name));$(id).title=label;$(id).setAttribute('aria-label',label)}
document.querySelectorAll('[data-ic]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.ic)));
const names=['','Pedestal','Pedestal + spike','Isolated spike'];
const scene=beamScene($('space')),movie=movies(),logbook=[];
let busy=false,paint=0,scanE,worker,job=0,last=null,sound=false,audioCtx;
const schedule=()=>{cancelAnimationFrame(paint);paint=requestAnimationFrame(draw)};
function preset(c){
 Object.assign(s,{beam:true,c,idx:2,e:c===1?.125:.25,sigma:M.sigma,u:M.peakU,radius:false,zoom:false,comparison:false});
 s.q=M.charge(M.required(s.e,s.sigma,s.u),c,curves[c][2].w);
 selectedTime=0;render()
}
function render(){
 const {c,idx,beam,sigma,u}=s;
 Object.assign(s,curves[c][idx]);
 if(beam){s.k=M.current(s.q,c,s.w);s.e=Number(M.field(s.k,sigma,u).toPrecision(14))}
 else{s.k=M.required(s.e,sigma,u);s.q=M.charge(s.k,c,s.w)}
 const {w,curve,k,q,e}=s;
 document.querySelectorAll('[data-case]').forEach(b=>pressed(b,+b.dataset.case===c));
 for(const [id,test] of Object.entries({beamMode:beam,fieldMode:!beam,radial:s.radius,time:!s.radius}))pressed($(id),test);
 $('charge').hidden=!beam;$('fieldControls').hidden=beam;
 $('widthLabel').textContent=c===1?'Pedestal FWHM':'Spike FWHM';set('duration',duration(c,w));
 const steps=curves[c].length;
 slider('width',idx,0,steps-1);$('width').setAttribute('aria-valuetext',duration(c,w));
 set('ticks',curves[c].map(({w},i)=>'<button style="left:'+100*i/(steps-1)+'%" aria-pressed="'+(i===idx)+'" data-tick="'+i+'">'+(c===1?(w/1000).toFixed(2):w)+'</button>').join(''));
 $('E').min=curve.min;$('E').max=curve.max;slider('Erange',e,curve.min,curve.max);
 numberInput('E',e);numberInput('Q',q);numberInput('S',sigma);
 slider('Qrange',Math.log(q/.001)/Math.log(5e6)*2000);
 $('Qrange').setAttribute('aria-valuetext',fmt(q)+' pC');slider('Urange',u);slider('Srange',sigma);
 set('offset',u.toFixed(3)+' σᵣ');
 const high=e>curve.max+1e-9,low=e<curve.min-1e-9;
 $('launch').disabled=high;
 $('hint').classList.toggle('warn',high||low);
 set('hint',high?'Above '+curve.max+' a.u. · <button class="link" id="fit">Fit charge to scan</button>':low?'Below scan · Direct solve only. Tiny yields have limited precision.':
 (c===2?'Peak current is 30% pedestal + 70% spike. ':'')+(beam?'Duration changes at fixed charge.':'Duration changes at fixed field.'));
 if(high)$('fit').onclick=()=>{s.q=M.charge(M.required(curve.max,sigma,u),c,w);render()};
 const data=[['Peak current',fmt(k),'kA'],['Peak field',fmt(e*M.au),'GV/m'],[beam?'Local field':'Charge',fmt(beam?e:q),beam?'a.u.':'pC'],['Target radius',fmt(u*sigma),'μm']];
 set('readouts',data.map(([label,v,unit])=>'<div><small>'+label+'</small><b>'+v+'</b><span>'+unit+'</span></div>').join(''));
 scene.update(s);schedule()
}
function setOffset(u){s.beam=true;s.q=clamp(s.q,.001,5000);s.u=u;render()}
for(const button of document.querySelectorAll('[data-case]')){
 const c=+button.dataset.case;
 button.onclick=()=>preset(c);button.querySelector('.glyph').innerHTML=Charts.glyph(c);
 button.title='Case '+c+' · '+names[c]+' · '+duration(c,curves[c][2].w);
}
$('width').oninput=ev=>{s.idx=+ev.target.value;render()};
$('ticks').onclick=ev=>{if(ev.target.dataset.tick!=null){s.idx=+ev.target.dataset.tick;render()}};
$('Qrange').oninput=ev=>{s.q=.001*5e6**(+ev.target.value/2000);render()};
$('Srange').oninput=ev=>{s.sigma=+ev.target.value;render()};
$('Erange').oninput=ev=>{s.e=+ev.target.value;render()};
$('Urange').oninput=ev=>setOffset(+ev.target.value);
$('peak').onclick=()=>setOffset(M.peakU);
$('reset').onclick=()=>{scene.home();preset(s.c)};
$('beamMode').onclick=()=>{s.beam=true;s.q=clamp(s.q,.001,5000);render()};
$('fieldMode').onclick=()=>{s.beam=false;s.e=clamp(s.e,s.curve.min,s.curve.max);s.sigma=M.sigma;s.u=M.peakU;render()};
for(const [id,prop] of [['Q','q'],['E','e'],['S','sigma']]){
 const el=$(id);
 el.oninput=()=>{if(el.value&&el.validity.valid){s[prop]=+el.value;render()}};
 el.onblur=()=>{el.value=fmt(s[prop],6)};
 el.onkeydown=ev=>{if(ev.key==='Enter')el.blur()};
}
$('time').onclick=()=>{s.radius=false;render()};$('radial').onclick=()=>{s.radius=true;render()};
function draw(){
 if($('setup').hidden){scanPlots();movie.paint();return}
 if(!$('fieldPlot').clientWidth)return;
 const plot=$('fieldPlot'),{c,w,radius,zoom}=s;
 const map=Charts.field(plot,s);
 plot.pick=ev=>{
  const v=map(ev.clientX-plot.getBoundingClientRect().left);
  if(radius)setOffset(v);
  else{selectedTime=v/(c===2&&!zoom?M.long/500:c===1?w/500:2*w);fieldMap();cursor()}
 };
 function cursor(){
  const old=plot.querySelector('.cursor');if(old)old.remove();
  if(radius||!selectedTime)return;
  const a=document.createElement('i');a.className='cursor';
  a.style.cssText='position:absolute;top:10px;bottom:41px;border-left:1px dashed white;left:'+(55+(plot.clientWidth-75)*(1+selectedTime)/2)+'px';plot.append(a);
 }
 cursor();fieldMap();
 set('fieldNote','<span>'+(radius?'Drag to move the target':c===2?'8.33 fs + '+w+' as':duration(c,w)+' FWHM')+'</span>'+(c===2&&!radius?'<button class="link" id="zoom">'+(zoom?'Full pulse':'Zoom to spike')+'</button>':'<span>10 GeV beam</span>'));
 if($('zoom'))$('zoom').onclick=()=>{s.zoom=!zoom;selectedTime=0;schedule()};
}
for(const id of ['map','fieldPlot','wave','ionPlot','orderPlot']){
 const el=$(id);
 el.onpointerdown=ev=>{if(ev.button!==0||!el.pick)return;el.setPointerCapture(ev.pointerId);el.pick(ev)};
 el.onpointermove=ev=>{if(el.hasPointerCapture(ev.pointerId))el.pick(ev)};
}
function beep(a,b,seconds,vol=.05){
 if(!sound||!audioCtx)return;
 const now=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
 o.frequency.setValueAtTime(a,now);o.frequency.exponentialRampToValueAtTime(b,now+seconds);
 g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(vol,now+.04);g.gain.exponentialRampToValueAtTime(.0001,now+seconds);
 o.connect(g).connect(audioCtx.destination);o.start();o.stop(now+seconds)
}
$('audio').onclick=()=>{if(!audioCtx)audioCtx=new AudioContext();sound=!sound;if(sound)audioCtx.resume();else audioCtx.suspend();beep(440,740,.18);iconButton('audio',sound?'sound':'mute',sound?'Mute sounds':'Turn sound on')};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{show('Fullscreen','<p>Fullscreen is unavailable in this browser. Open the GitHub Pages link in a separate tab.</p>')}};
document.onfullscreenchange=()=>iconButton('full',document.fullscreenElement?'small':'full','Toggle fullscreen');
function setBusy(v){
 busy=v;document.body.classList.toggle('busy',v);$('flying').hidden=$('distance').hidden=!v;
 $('normal').hidden=$('camera').hidden=v;$('historyBtn').disabled=v;
 if(!v){set('stage','Beam ready');scene.fly(-1)}
}
function launch(){
 if(busy||$('launch').disabled)return;
 movie.stop();const ticket=++job;
 $('results').hidden=true;$('setup').hidden=false;setBusy(true);window.scrollTo(0,0);
 let start=performance.now(),result=null,progress=0,skip=false,hit=false;
 set('stage','Accelerating');beep(55,420,2.5);
 const key=[s.c,s.w,s.e].join('/');
 const reused=last?.key===key;
 if(reused)result=last.data;
 else{
  const url=URL.createObjectURL(new Blob(['('+function(){
   self.onmessage=ev=>{try{const data=propagate(ev.data,p=>postMessage(p));postMessage({data},data.frames.map(frame=>frame.buffer))}catch(error){postMessage({error:error.message})}};
  }.toString()+')();\n'+propagate.toString()],{type:'text/javascript'}));
  const fail=()=>{if(ticket!==job)return;job++;worker?.terminate();setBusy(false);show('Shot interrupted','<p>The browser could not complete the 1D propagation. Your settings are preserved. Close this message and launch again.</p>')};
  try{worker=new Worker(url)}catch{fail();return}finally{URL.revokeObjectURL(url)}
  worker.onmessage=ev=>{if(ticket!==job)return;const m=ev.data;if(m.error){fail();return}if(m.data){result=m.data;worker.terminate();last={key,data:result}}else progress=m.progress};
  worker.onerror=fail;worker.postMessage({c:s.c,w:s.w,e:s.e});
 }
 $('skip').onclick=()=>{skip=true};
 function advance(now){
  if(ticket!==job)return;
  let p=skip?1:clamp((now-start)/6000,0,1);
  scene.fly(p);$('distance').style.setProperty('--travel',100*p+'%');
  if(p>.77&&!hit){hit=true;beep(570,46,.8,.09)}
  const label=p<.22?'Launching':p<.53?'In flight':p<.78?'Approaching gas':p<1?'Interaction':'Solving TDSE · '+Math.round(100*progress)+'%';
  if($('stage').textContent!==label)set('stage',label);
  if($('skip').textContent!==(p<1?'Skip flight':'Cancel'))$('skip').textContent=p<1?'Skip flight':'Cancel';
  if(p>=1&&!result)$('skip').onclick=cancel;
  if(p>=1&&result){setBusy(false);finish(result,reused)}else requestAnimationFrame(advance);
 }
 requestAnimationFrame(advance)
}
function cancel(){job++;worker?.terminate();setBusy(false);schedule()}
function finish(data,reused){
 const exact=s.curve.at(s.e,true);
 s.answer={p:data.ion,bound:data.bound,k:exact?.k,exact:!!exact?.exact,direct:true};
 const shot={...s,seq:(logbook[0]?.seq||0)+1};
 logbook.unshift(shot);if(logbook.length>30)logbook.pop();
 set('count',logbook.length);$('play').blur();
 $('setup').hidden=true;$('results').hidden=false;
 set('shotTitle','Shot '+String(shot.seq).padStart(2,'0')+' · '+names[s.c]);
 set('yield',pct(data.ion));set('origin',(reused?'Replayed TDSE':'Live TDSE')+' · '+data.n.toLocaleString('en-US')+' grid points'+(data.ion<1e-8?' · Near numerical floor':''));
 const a=s.answer,ex=sum(a.bound.slice(1));
 const groups=[['1g · ground',a.bound[0],'#61d5ff'],['2u',a.bound[1],'#958bea'],['Higher g',sum(a.bound.filter((_,j)=>j>=2&&!(j%2))),'#bb99ff'],['Higher u',sum(a.bound.filter((_,j)=>j>=3&&j%2)),'#e5b8ff'],['Ionized',a.p,'#ffb96a']];
 set('bars',groups.map(([name,v,col])=>'<div class="bar" style="--bar:'+col+'"><span>'+name+'</span><div><div style="width:'+100*v+'%"></div></div><b>'+pct(v)+'</b></div>').join(''));
 set('summary',[['Bound excitation',pct(ex)],['Duration',duration(s.c,s.w)],['Peak field',fmt(s.e)+' a.u.'],['Peak current',fmt(s.k)+' kA'],['Charge',fmt(s.q)+' pC'],['Target radius',fmt(s.u*s.sigma)+' μm']].map(([k,v])=>'<div class="line"><span>'+k+'</span><b>'+v+'</b></div>').join(''));
 scanE=s.e;movie.load(data,shot);scanPlots();beep(600,900,.23);
}
function back(){if(busy)cancel();movie.stop();$('results').hidden=true;$('setup').hidden=false;render();window.scrollTo(0,0)}
$('back').onclick=back;$('fresh').onclick=()=>{back();scene.home();preset(3)};
$('launch').onclick=$('again').onclick=launch;
function scanPlots(){
 if($('results').hidden)return;
 const a=s.curve.at(scanE),match=Math.abs(scanE-s.e)<1e-9;
 const p=match?s.answer.p:a?.p;
 const can=s.c===3&&s.w===100;
 const state={...s,e:scanE,answer:a,comparison:s.comparison&&can};
 for(const [id,order] of [['ionPlot',false],['orderPlot',true]]){
  const el=$(id),map=Charts.response(el,state,order);
  el.setAttribute('aria-valuemin',s.curve.min);el.setAttribute('aria-valuemax',s.curve.max);el.setAttribute('aria-valuenow',clamp(scanE,s.curve.min,s.curve.max));
  el.pick=ev=>{scanE=map(ev.clientX-el.getBoundingClientRect().left);scanPlots()};
  el.onkeydown=ev=>{if(!ev.key.startsWith('Arrow'))return;ev.preventDefault();const up=['ArrowUp','ArrowRight'].includes(ev.key),list=s.curve.rows.map(r=>r[0]);scanE=up?list.find(q=>q>scanE+1e-9)??s.curve.max:list.reverse().find(q=>q<scanE-1e-9)??s.curve.min;scanPlots()};
 }
 pressed($('log'),s.isLog);pressed($('linear'),!s.isLog);
 set('ionNote','<span>'+(match?'Shot':a?.exact?'Sample':'Interpolated')+' · '+fmt(scanE)+' a.u. · <b>'+pct(p)+'</b></span>'+(can?'<button id="dyson" class="link">'+(s.comparison?'Hide Dyson':'Compare Dyson')+'</button>':''));
 if($('dyson'))$('dyson').onclick=()=>{s.comparison=!s.comparison;scanPlots()};
 const [p1,p12]=M.perturbative(scanE);set('comparison',state.comparison?'<span style="color:#53cbe4">U⁽¹⁾ '+pct(p1)+'</span> · U⁽¹⁾ + U⁽²⁾ '+(p12>1?'exceeds 1':pct(p12)):'');
 set('orderNote','<span>'+(a?'k<sub>eff</sub> = <b>'+a.k.toFixed(2)+'</b>':'Shot below scan')+'</span>'+(match?'<span>Drag either plot to inspect</span>':'<button class="link" id="returnScan">Shot</button><button class="link" id="loadScan">Use setting</button>'));
 if(!match){
  $('returnScan').onclick=()=>{scanE=s.e;scanPlots()};
  $('loadScan').onclick=()=>{s.beam=false;s.e=scanE;s.u=M.peakU;s.sigma=M.sigma;back()}
 }
}
$('log').onclick=()=>{s.isLog=true;scanPlots()};$('linear').onclick=()=>{s.isLog=false;scanPlots()};
$('historyBtn').onclick=$('compare').onclick=()=>{
 show('Shot log',logbook.length?'<p>Load a previous setup to repeat it or fine-tune the beam. The last 30 shots stay in this tab.</p><table><thead><tr><th>Shot</th><th>Profile</th><th>FWHM</th><th>pC</th><th>Field (a.u.)</th><th>Ionized</th><th>Excited</th><th></th></tr></thead><tbody>'+logbook.map((a,i)=>'<tr><td>'+a.seq+'</td><td>'+['','Pedestal','Mixed','Spike'][a.c]+'</td><td>'+duration(a.c,a.w)+'</td><td>'+fmt(a.q,3)+'</td><td>'+fmt(a.e)+'</td><td>'+pct(a.answer.p)+'</td><td>'+pct(sum(a.answer.bound.slice(1)))+'</td><td><button class="link" data-load="'+i+'">Load</button></td></tr>').join('')+'</tbody></table>':'<p>Launch a beam to record a shot. Compare ionization and bound excitation for different profiles here.</p>');
 document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>{Object.assign(s,logbook[+b.dataset.load]);$('dialog').close();back()})
};
window.addEventListener('keydown',ev=>{
 if($('dialog').open||ev.altKey||ev.ctrlKey||ev.metaKey||ev.repeat)return;
 if(ev.key==='Escape'&&busy){cancel();return}
 if(ev.target.matches('input,a')||ev.target.matches('button:focus-visible'))return;
 if(ev.code==='Space'){ev.preventDefault();if(busy)$('skip').click();else if($('setup').hidden)$('play').click();else launch()}
 if(!busy&&!$('setup').hidden&&['1','2','3'].includes(ev.key))preset(+ev.key)
});
const observer=new ResizeObserver(schedule);
for(const id of ['fieldPlot','ionPlot','orderPlot','map'])observer.observe($(id));
const initialProfile=new URLSearchParams(location.search).get('profile');
preset(initialProfile==='mixed'?2:initialProfile==='pedestal'?1:3);
