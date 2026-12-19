'use strict';
const Charts=(()=>{
 const colors={field:'#46d9ff',ion:'#ffba6d',order:'#ad97ff'};
 const log=Math.log10;
 const sup=n=>String(n).split('').map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)]||'⁻').join('');
 const number=x=>String(+x.toPrecision(4)).replace('-','−');
 const text=(x,y,s,cls='',anchor='middle')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="'+anchor+'">'+s+'</text>';
 const line=(x1,y1,x2,y2,attr='class="grid"')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+attr+'/>';
 const path=(d,stroke,width=2,attr='')=>'<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+width+'" fill="none" stroke-linecap="round" stroke-linejoin="round" '+attr+'/>';
 const pt=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
 function trace(f,steps=240){return Array.from({length:steps+1},(_,i)=>(i?'L':'M')+f(i/steps)).join('')}
 function axis(box,opts){
   const {x0,x1,y0,y1,xt,yt,xlabel,ylabel,color}=opts;
   const w=Math.max(box.clientWidth,225),h=Math.max(box.clientHeight,160);
   const L=ylabel?55:39,R=w-20,T=10,B=h-41;
   const X=x=>L+(R-L)*(x-x0)/(x1-x0),Y=y=>B-(B-T)*(y-y0)/(y1-y0);
   const id=box.id;
   let g='<svg viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient x1="0" x2="0" y1="0" y2="1" id="'+id+'Fade"><stop stop-color="'+color+'" stop-opacity=".18"/><stop offset="1" stop-color="'+color+'" stop-opacity=".01"/></linearGradient><clipPath id="'+id+'Clip"><rect x="'+L+'" y="'+(T-3)+'" width="'+(R-L)+'" height="'+(B-T+5)+'"/></clipPath></defs>';
   for(const [n,s] of yt)g+=line(L,Y(n),R,Y(n))+text(L-8,Y(n)+4,s,'','end');
   for(const [n,s] of xt)g+=line(X(n),T,X(n),B)+text(X(n),B+17,s);
   g+=line(L,T,L,B,'stroke="#40516c"')+line(L,B,R,B,'stroke="#40516c"');
   g+=text((L+R)/2,h-4,xlabel,'axisTitle');
   if(ylabel)g+='<g transform="translate(13 '+(B+T)/2+') rotate(-90)">'+text(0,0,ylabel,'axisTitle')+'</g>';
   const dot=(x,y)=>line(x,B,x,y,'stroke="'+color+'" stroke-dasharray="4 3" opacity=".75"')+
     line(L,y,x,y,'stroke="'+color+'" stroke-dasharray="4 3" opacity=".6"')+
     '<circle cx="'+x+'" cy="'+y+'" r="9" fill="'+color+'" opacity=".15"/><circle cx="'+x+'" cy="'+y+'" r="5" fill="'+color+'" stroke="white" stroke-width="2"/>';
   return {L,R,T,B,X,Y,dot,put:s=>{box.innerHTML=g+s+'</svg>'},clip:s=>'<g clip-path="url(#'+id+'Clip)">'+s+'</g>',
     fill:d=>'<path d="'+d+' L'+pt(R,B)+' L'+pt(L,B)+' Z" fill="url(#'+id+'Fade)"/>',toX:f=>x0+(x1-x0)*Math.max(0,Math.min(1,(f-L)/(R-L)))};
 }
 function nice(v){
   const mag=10**Math.floor(log(v||1));
   return ([1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(x=>x>=v/mag)||10)*mag;
 }
 function field(box,s){
   const {c,w,e,k,u,sigma,radius,zoom}=s,full=c===2&&!zoom,fs=c===1||full;
   const color=colors.field,scale=fs?1000:1;
   const extent=radius?6:(full?M.long:w)*2/scale;
   const lo=radius?0:-extent;
   const fieldAt=t=>radius?M.field(k,sigma,t):e*M.waveform(t*scale,c,w);
   const ymax=nice(Math.max(.0001,(radius?M.field(k,sigma,M.peakU):e))*M.au*1.02);
   const xt=(radius?[0,1,2,3,4,5,6]:[-2,-1,0,1,2].map(i=>extent*i/2)).map(x=>[x,number(x)]);
   const parts=[1.5,3,6].some(v=>Math.abs(Math.log10(ymax/v)-Math.round(Math.log10(ymax/v)))<1e-8)?3:4;
   const yt=Array.from({length:parts+1},(_,i)=>[i*ymax/parts,number(i*ymax/parts)]);
   const A=axis(box,{x0:lo,x1:extent,y0:0,y1:ymax,xt,yt,xlabel:radius?'Offset  rᵦ / σᵣ':'Time ('+(fs?'fs':'as')+')',ylabel:'Field (GV/m)',color});
   const {X,Y}=A,d=trace(t=>{const z=lo+(extent-lo)*t;return pt(X(z),Y(fieldAt(z)*M.au))},full?1600:320);
   let html=A.fill(d);
   if(c===2&&!radius){
     html+=path(trace(t=>{const z=lo+(extent-lo)*t;return pt(X(z),Y(.3*e*M.au*M.waveform(z*scale,1,M.long)))}),'#7c93ad',1.5,'stroke-dasharray="4 4"');
   }
   if(!radius&&c!==2){
     const xl=X(-w/scale/2),xr=X(w/scale/2),y=Y(e*M.au/2);
     html+=line(xl,y,xr,y,'stroke="'+color+'" stroke-dasharray="3 2"')+text(xr+7,y-5,'FWHM','mark','start');
   }
   html+=path(d,color,2.6);
   if(radius)html+=A.dot(X(u),Y(e*M.au));
   A.put(html);
   return A.toX;
 }
 function response(box,{curve,e,answer,isLog,comparison},order){
   const color=order?colors.order:colors.ion;
   const x0=log(M.intensity(curve.min)),x1=log(M.intensity(curve.max));
   const samples=Array.from({length:481},(_,i)=>{
     const x=x0+(x1-x0)*i/480;
     const f=Math.sqrt(10**x/M.SI),r=curve.at(f);
     return {x,f,k:r.k,p:r.p};
   });
   const ticks=[];
   for(let v=Math.ceil(x0);v<=Math.floor(x1);v++)ticks.push([v,'10'+sup(v)]);
   if(ticks.length===2){
     const mid=ticks[0][0]+Math.log10(3);
     ticks.splice(1,0,[mid,'3×10'+sup(ticks[0][0])]);
     const last=ticks.at(-1)[0]+Math.log10(3);
     if(last<x1-.1)ticks.push([last,'3×10'+sup(ticks.at(-1)[0])]);
   }
   const kmax=nice(Math.max(...samples.map(a=>a.k))*1.02);
   const kmin=Math.min(0,Math.floor(Math.min(...samples.map(a=>a.k))+1e-8));
   const y0=order?kmin:isLog?Math.floor(log(Math.min(...samples.map(a=>a.p)))):0;
   const y1=order?kmax:isLog?0:1;
   let yt=[];
   if(!order&&isLog){
     const step=Math.ceil(-y0/5);
     for(let v=0;v>=y0;v-=step)yt.push([v,v?'10'+sup(v):'1']);
   }else{
     const n=order&&[1.5,3,6,15,30].includes(y1)&&!y0?3:order&&[2.5,5,10,20].includes(y1)&&!y0?5:4;
     for(let i=0;i<=n;i++){const y=y0+(y1-y0)*i/n;yt.push([y,number(y)])}
   }
   const A=axis(box,{x0,x1,y0,y1,xt:ticks,yt,xlabel:'Equivalent peak intensity (W/cm²)',ylabel:order?'kₑff':'Pᵢₒₙ',color});
   const {X,Y}=A,yp=p=>Y(isLog?log(p):p);
   const d=samples.map(({x,k,p},i)=>(i?'L':'M')+pt(X(x),order?Y(k):yp(p))).join('');
   let g=A.fill(d);
   if(!order&&comparison){
      for(let i=0;i<2;i++){
        let q='';
        for(const {x,f} of samples){const val=M.perturbative(f)[i];if(val>1)break;q+=(q?'L':'M')+pt(X(x),yp(val))}
        g+=A.clip(path(q,i?'#bc98fb':'#53cbe4',1.9,'stroke-dasharray="'+(i?'6 3':'2 4')+'"'));
      }
   }
   if(order&&y1>=1&&y0<=1)g+=line(A.L,Y(1),A.R,Y(1),'stroke="#85a9aa" stroke-dasharray="4 4"');
   g+=path(d,color,2.5);
   if(!order)for(const row of curve.rows)g+='<circle cx="'+X(log(M.intensity(row[0])))+'" cy="'+yp(row[1])+'" r="2.3" stroke="'+color+'" stroke-width="1.2" fill="#0d1626"/>';
   if(answer)g+=A.dot(X(log(M.intensity(e))),order?Y(answer.k):yp(answer.p));
   A.put(g);
   return px=>Math.sqrt(10**A.toX(px)/M.SI);
 }
 function glyph(c){
   const d=trace(t=>{const z=t*2-1;const y=(p)=>Math.exp(-.5*(z/p)**2);
     return pt(1+t*48,28-23*(c===1?y(.44):c===2?.3*y(.45)+.7*y(.09):y(.105)))},110);
   return '<svg aria-hidden="true" viewBox="0 0 50 32"><path d="'+d+' L49 28 H1Z" fill="currentColor" opacity=".1"/>'+path(d,'currentColor',2)+'</svg>';
 }
 return {field,response,glyph,sup};
})();
