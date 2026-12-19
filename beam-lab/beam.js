'use strict';
// A perspective camera follows the bunch centroid through a cylindrical beamline.
// Geometry, motion, charge-density colour mapping and the gas are schematic.
function beamScene(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});
 let seed=200151;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const gaussian=()=>Math.sqrt(-2*Math.log(1-rand()))*cos(tau*rand());
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const dots=Array.from({length:8040},()=>[gaussian(),gaussian(),gaussian(),rand(),rand(),rand()]);
 const vapour=Array.from({length:1200},()=>[gaussian()*2.7,gaussian()*3.6,gaussian()*.8,rand(),rand()]);
 const dust=Array.from({length:620},()=>[rand()*tau,3.5+rand()*6,rand()*55,rand()]);
 const pal=[[106,67,255],[39,110,255],[20,223,255],[255,174,59],[255,50,92]];
 const color=(v,a=1)=>{
  let f=clamp(v)*3.99999,j=f|0;
  return 'rgba('+pal[j].map((n,k)=>Math.round(n+(pal[j+1][k]-n)*(f-j))).join(',')+','+a+')';
 };
 let W=0,H=0,scale=1,yaw=.53,pitch=.19,zoom=1,drag=null,t=0,prev=0,model,flight=-1,paused=false,dirty=true;
 let mix=0,spike=1,boost=0,signature,hue=.34,sz=.43,long=1.32,travel=0,view='follow',density=.34,desiredR=.43,desiredZ=1.32;
 let ca,sa,ce,se,dist,F,shift;
 function project(x,y,z){
  const f=z*ca-x*sa,d=dist+ce*f+se*y;
  const k=F/Math.max(.2,d);
  return [W*.48+(x*ca+z*sa)*k,H*.51+(y*ce-se*f)*k,k,d]
 }
 function line(a,b,c,width=1){
  if(a[3]<.4||b[3]<.4)return;
  ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineWidth=width;ctx.strokeStyle=c;ctx.stroke();
 }
 function haze(x,y,w,h,col,a=0){
  if(w<1||h<1||!Number.isFinite(w+h+x+y))return;
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(w,h);
  let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 function ring(z,r,start,end,col,width,seg=76){
  ctx.beginPath();let go=false;
  for(let j=0;j<=seg;j++){
   const a=start+(end-start)*j/seg;
   const p=project(cos(a)*r,sin(a)*r,z);
   if(p[3]<.45){go=false;continue}
   if(go)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);go=true
  }
  ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke();
 }
 function pipe(){
  ctx.fillStyle='#030713';ctx.fillRect(0,0,W,H);
  const vp=project(0,0,200);
  haze(vp[0],vp[1],W*.9,H*1.6,'#1b4178');
  const R=8.1,pitch=5.7,phase=travel%pitch;
  const end=project(0,0,139);
  haze(end[0],end[1],end[2]*12,end[2]*12,'#031127');
  for(let j=0;j<20;j++){
    let zz=138+j*10-phase;
    ring(zz,8,0,tau,'#0a1a36',2);
    ring(zz,7.98,0,tau,'#26538077',.6)
  }
  const lens=project(0,0,338);
  haze(lens[0],lens[1],lens[2]*20,lens[2]*16,'#458ffe');
  haze(lens[0],lens[1],lens[2]*9,lens[2]*7,'#d0f5ff');
  const tube=(a,z,r=R)=>project(r*cos(a),r*sin(a),z);
  // Back-to-front cylinder lighting and ribs. Recessed lights are in world space.
  for(let j=0;j<80;j++){
   const a=j*tau/80,lit=j%10===3;
   const start=tube(a,130),end=tube(a,-3.25);
   if(end[3]<.45)continue;
   line(start,end,'rgba(62,94,138,'+(.045+.09*cos(a*3)**2)+')',j%5===0?8:1.1);
   if(lit){
    line(start,end,'#0b417055',12);line(start,end,'#50b5ff65',1.2);
   }
  }
  for(let i=23;i>=-1;i--){
   const z=i*pitch-phase;
   if(z<-5)continue;
   const k=clamp(45/(z+44)),px=clamp(W/(z+15)/17, .42,3.8);
   const metal=(l,b=.9)=>'rgba('+[l*.54,l*.76,l].map(x=>Math.round(x*k)).join(',')+','+b+')';
   ring(z,R,0,tau,metal(21),px*11);
   ring(z+.05,R,0,tau,metal(54),px*1.2);
   ring(z,R-.20,0,tau,metal(10),px*4);
   ring(z,R-.27,0,tau,metal(80,.7),px*.6);
   ring(z-.12,R-.04,0,tau,metal(38),px*1.5);
   if(i>11)continue;
   for(let m=0;m<16;m++){
    const a=(m+.5)*tau/16,b=a+.21;
    const p=tube(a,z,R-.18);
    if(p[3]<=.5||p[0]<-W*.36||p[0]>W*1.3||p[1]<-H*.65||p[1]>H*1.65)continue;
    ring(z,R-.08,a,b,metal(m%2?40:63),px*3,8);
    if(m%4===0||m%4===2){
     const c=m%4===0?'#55caff':'#7395ff';
     ring(z,R-.28,a,b,c+'32',px*5,8);
     ring(z,R-.28,a,b,c+'bb',px*.8,8);
     const t0=tube(a,z+.4),t1=tube(a,z+pitch-.8);
     line(t0,t1,'#030812',px*4);line(t0,t1,'#3696ff77',px*1.5);line(t0,t1,'#aeedff',px*.38);
    }else if(i%2===0){
     ring(z,R-.13,a,a+.036,'#fe9a52',px*1.7,3);
    }
   }
  }
  ctx.globalCompositeOperation='lighter';
  for(const [a,r,z,f] of dust){
   const d=(z+55-travel%55)%55-5,p=project(r*cos(a),r*sin(a),d);
   if(p[0]<0||p[0]>W||p[1]<0||p[1]>H||p[3]<1)continue;
   line(p,project(r*cos(a),r*sin(a),d+.08+f*(flight<0?.4:1.45)),f>.94?'#fb9c5b9e':'#78bcff59',Math.max(.5,f*1.5))
  }
  ctx.globalCompositeOperation='source-over';
 }
 function gas(z){
  const centre=project(0,0,z);
  if(centre[3]<.5)return;
  ctx.globalCompositeOperation='lighter';
  let hit=Math.exp(-.5*(z/1.9)**2);
  const prob=model.curve.at(Math.min(model.curve.max,model.e))?.p||0;
  const r=centre[2];
  haze(centre[0],centre[1],r*1.9,r*7,'#562593b6');
  for(let j=0;j<12;j++){
    const p=project(.28*sin(j*7),j*.75-4,z+.43*cos(j));
    haze(p[0],p[1],r*(1.2+.35*cos(j)),r*1.1,'#67259452')
  }
  haze(centre[0],centre[1],centre[2]*4,centre[2]*8,'rgba(121,69,197,'+(.38+hit*.35)+')');
  for(const [x,y,q,f,w] of vapour){
   const off=Math.max(0,-z-q),impulse=w<prob?off*.38*f:0,dx=x+Math.sign(x)*impulse,dy=y+Math.sign(y)*impulse;
   const p=project(dx,dy,z+q);
   if(p[3]<1||p[0]<-8||p[0]>W+8||p[1]<-8||p[1]>H+8)continue;
   const l=clamp(p[2]*.017*(.55+w),.6,4);
   ctx.fillStyle=off&&w<prob?'#ff985d':f>.88?'#f4e3ff':'#c998ffb0';ctx.beginPath();ctx.arc(p[0],p[1],l,0,tau);ctx.fill();
   if(f>.86)haze(p[0],p[1],l*8,l*8,'#9057ee64');
   if(off>0&&w<prob){
    const trail=project(dx+Math.sign(dx)*off*f,dy+Math.sign(dy)*off*f,z+q);
    line(p,trail,'#ff914a77',1.6);
    haze(trail[0],trail[1],l*6,l*6,'#ff9047bf');
   }
  }
  if(hit>.005)haze(centre[0],centre[1],W*.67,H*.66,'rgba(255,180,117,'+hit*.62+')');
  ctx.globalCompositeOperation='source-over';
 }
 function bunch(){
  const p=project(0,0,shift),c=project(0,0,shift+1),angle=Math.atan2(c[1]-p[1],c[0]-p[0]);
  const f=p[2],ry=Math.max(3,sz*f),axis=Math.hypot(sa,ca*se);
  const spin=.26*t,cs=cos(spin),sn=sin(spin);
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  // Both populations share the same centre and transverse sigma. The 3D
  // view stretches the short component and oversamples it for visibility.
  function layer(narrow,length,opacity,tint){
   if(opacity<.003)return;
   const rx=Math.max(2,f*Math.hypot(axis*length,ca*ce*sz));
   const light=(narrow?.78:.50)*opacity*(.70+.48*hue);
   haze(p[0],p[1],rx*3.8,ry*4.7,color(tint,.43*light),angle);
   haze(p[0],p[1],rx*2.5,ry*2.4,color(tint,.68*light),angle);
   haze(p[0],p[1],rx*1.84,ry*1.22,color(tint,.52*light),angle);
   if(narrow)haze(p[0],p[1],rx*1.12,ry*1.45,'rgba(208,249,255,'+.45*light+')',angle);
   const base=narrow?1950:4200,amt=Math.round(base*(W<520?.56:1)*(.68+.59*hue));
   const ink=[color(tint,.27),color(tint,.52),color(tint,.81),'#ddf9ffbd'];
   ctx.globalAlpha=opacity;
   for(let j=0;j<amt;j++){
    const [a,b,l,k,u,v]=dots[narrow?5450+j:j];
    // A small coherent circulation keeps each Gaussian stationary on average.
    const z=shift+length*l,x=sz*(a*cs-b*sn),y=sz*(b*cs+a*sn);
    const q=project(x,y,z);
    if(q[3]<1||q[0]<-4||q[0]>W+4||q[1]<-4||q[1]>H+4)continue;
    const r=clamp((.42+v*v*1.05)*Math.sqrt(q[2]/76),.48,2.7);
    const idx=Math.min(3,Math.floor(k*(narrow?3.38:3.20)));
    if(u<.32){
     const trail=(.035+v**4*(narrow?.25:.74))*(1+.5*boost+(flight>=0?.75:0));
     line(q,project(x,y,z-trail),ink[idx],r*.84);
    }else{
     ctx.fillStyle=ink[idx];ctx.beginPath();ctx.arc(q[0],q[1],r,0,tau);ctx.fill();
     if(k>.982)haze(q[0],q[1],r*5,r*5,color(tint,.34));
    }
   }
   ctx.globalAlpha=1;
  }
  layer(false,model.c===1?long:4.35,mix,clamp(hue-.28*spike));
  layer(true,model.c===1?.25:long,spike,hue);
  // Short streaks ride past the bunch. They grow during compression.
  for(let j=0;j<97;j++){
   const [a,b,l,k,u,v]=dots[j];
   const z=shift-((t*(3+v*2)+k*8)%8)-.24;
   const q=project(a*sz*1.22,b*sz*1.22,z),tail=project(a*sz*1.22,b*sz*1.22,z-(.18+u*.96)*(1+boost));
   if(q[3]>1.8)line(q,tail,color(hue,(.03+.19*u)*(.52+mix*.52+boost)),v*1.48+.22);
  }
  ctx.globalCompositeOperation='source-over';ctx.lineCap='butt';
 }
 function render(now){
  requestAnimationFrame(render);
  if(!W||!model||!canvas.clientWidth)return;
  if(!dirty&&(paused&&flight<0||now-prev<1000/42))return;
  const dt=Math.min(.08,(now-prev)/1000);prev=now;
  if(!paused||flight>=0)t+=dt;
  const f=paused?1:1-Math.exp(-dt*5.6);
  mix+=((model.c===1?1:model.c===2?.68:0)-mix)*f;
  spike+=((model.c===1?0:1)-spike)*f;
  boost=paused?0:boost*Math.exp(-dt*3.8);
  hue+=(density-hue)*f;long+=(desiredZ-long)*f;sz+=(desiredR-sz)*f;
  const run=flight>=0,turn=run?smooth(flight*3):0,side=run?smooth((flight-.47)*3.1):0;
  let y=yaw*(1-turn)+turn*(.06+side*.99),p=pitch*(1-turn)+turn*(.02+side*.21);
  if(!paused&&view==='follow'&&!drag&&!run){y+=.026*sin(.39*t);p+=.027*cos(.55*t)}
  ca=cos(y);sa=sin(y);ce=cos(p);se=sin(p);
  dist=(9.5/zoom)*(1-turn)+turn*(6.9+side*3.5);
  F=Math.min(W*.88,H*1.99);shift=run?Math.max(0,(flight-.8)*33):0;
  if(!run&&!paused)travel+=dt*(5.4+boost*9);
  if(run)travel=flight<.56?flight*71:.56*71+(flight-.56)*14;
  // Starting the opaque background in additive mode accumulates previous
  // frames. Keep lighting effects local even if a draw is interrupted.
  ctx.globalCompositeOperation='source-over';
  ctx.save();
  try{
   pipe();
   if(run&&flight>.25)gas((.78-flight)*(34+30*(1-smooth((flight-.4)/.25)))+shift);
   bunch();dirty=false;
  }finally{ctx.restore()}
 }
 function resize(){
  // Hiding the setup while showing a shot must not clear the last beam frame.
  if(!canvas.clientWidth||!canvas.clientHeight)return;
  W=canvas.clientWidth;H=canvas.clientHeight;scale=Math.min(1.7,devicePixelRatio||1);
  const w=Math.round(W*scale),h=Math.round(H*scale);
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  ctx.setTransform(scale,0,0,scale,0,0);dirty=true;
 }
 new ResizeObserver(resize).observe(canvas);resize();
 function camera(v){
  view=v;zoom=1;yaw=v==='chase'?0:1.10;pitch=v==='chase'?0:.26;dirty=true;
  for(const id of ['follow','chase'])pressed($(id),view===id);
 }
 function adjust(y,p,z){
  view='orbit';pressed($('follow'),false);pressed($('chase'),false);
  yaw=clamp(y,-1.45,1.45);pitch=clamp(p,-1,1);zoom=clamp(z,.76,2.15);dirty=true;
 }
 canvas.onpointerdown=ev=>{if(flight>=0)return;canvas.setPointerCapture(ev.pointerId);drag=[ev.clientX,ev.clientY,yaw,pitch]};
 canvas.onpointermove=ev=>{if(drag)adjust(drag[2]+(ev.clientX-drag[0])*.006,drag[3]-(ev.clientY-drag[1])*.006,zoom)};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=ev=>{if(flight<0){ev.preventDefault();adjust(yaw,pitch,zoom*Math.exp(-ev.deltaY*.001))}};
 canvas.onkeydown=ev=>{if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','+','-','='].includes(ev.key))return;
  ev.preventDefault();const key=ev.key;adjust(yaw+(key==='ArrowRight'?.09:key==='ArrowLeft'?-.09:0),pitch+(key==='ArrowUp'?.09:key==='ArrowDown'?-.09:0),zoom+('=+'.includes(key)?.1:key==='-'?-.1:0))};
 $('follow').onclick=$('homeCam').onclick=()=>camera('follow');$('chase').onclick=()=>camera('chase');
 function sync(){iconButton('freeze',paused?'play':'pause',paused?'Animate scene':'Pause scene')}
 $('freeze').onclick=()=>{paused=!paused;sync();dirty=true};
 camera(view);sync();requestAnimationFrame(render);
 return {update(s){
    const key=[s.c,s.w,s.sigma,s.k,s.u].join('/');
    if(key!==signature){boost=signature?1:0;signature=key}
    model=s;
    const den=s.k*1e3/(299792458*2*Math.PI*(s.sigma*1e-6)**2*1.602176634e-19)*1e-6;
    density=clamp(.5+.54*Math.log10(den/1.113e18));
    desiredZ=s.c===1?4.35*(s.w/M.long)**.64:.205*(s.w/100)**.90;
    desiredR=.51*(s.sigma/14.14)**.58;
    $('spectrum').style.setProperty('--d',100*density+'%');set('density',sci(den,3)+' cm⁻³');dirty=true;
   },fly(f){flight=f;dirty=true},home:()=>camera('follow')};
}

