// Validate browser propagation at the three references, refined grids and off grid.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..');
const run=require(path.join(root,'solver.js'));
const {M,SCANS}=new Function(['data','physics'].map(f=>fs.readFileSync(path.join(root,f+'.js'),'utf8')).join('\n')+';return {M,SCANS}')();
for(const [c,idx,e] of [[3,2,.25],[1,2,.125],[2,2,.25],[3,0,.5],[2,2,.3],[3,6,.01],[1,0,.15],[3,2,.15],[3,2,0]]){
 const [w,rows]=SCANS[c][idx],a=M.curve(rows).at(e,true);
 const q=M.charge(M.required(e,M.sigma,M.peakU),c,w);
 const actual=M.field(M.current(q,c,w),M.sigma,M.peakU);
 const b=run({c,w,e:actual},()=>{});
 if(c===2 && e===.25)assert.equal(b.n,2049);
 if(c===3 && e===.5)assert.equal(b.n,6149);
 assert(Math.abs(b.bound.reduce((a,v)=>a+v,0)+b.ion-1)<1e-8);
 if(a?.exact){
   assert(Math.max(...b.bound.map((p,i)=>Math.abs(p-a.bound[i])))<1e-8);
   assert(Math.abs(b.ion-a.p)<1e-8);
 }else if(e===0)assert(b.ion<1e-9);
 else assert(Math.abs(b.ion-.012797717482719906)<1e-9);
 assert(b.frames.length>150 && b.frames.length===b.times.length && b.times[0]<0 && b.times.at(-1)>0);
 assert(b.frames.every((f,j)=>f.length===4482&&f.every(Number.isFinite)&&(!j||b.times[j]>b.times[j-1])));
 for(const signal of [b.dipole,b.pairDipole]){
   assert(signal.length===b.times.length && signal.every(Number.isFinite));
   if(!e)assert(Math.max(...signal.map(Math.abs))<1e-9);
 }
 assert(b.loss.length===b.times.length && b.flux.length===b.times.length);
 assert(b.loss.every((loss,j)=>loss>=0 && loss<=1 && (!j||loss>=b.loss[j-1]-1e-9)));
 if(c===3 && e===.25){
   const [L,R]=b.flux.at(-1);
   assert(L/(L+R)>.9998 && R>0);
   assert(Math.abs(L-.10347528824)<1e-6 && Math.abs(R-.000013028815)<1e-8);
   assert(b.loss.at(-1)>1e-8 && b.absorbedNorm<1e-8);
   const reversed=run({c,w,e:-e},()=>{});
   assert(Math.abs(reversed.ion-b.ion)<1e-9);
   const crossings=[];
   for(let j=1;j<b.times.length;j++){
    const t=b.times[j],u=b.pairDipole[j-1],v=b.pairDipole[j];
    if(t>360&&u<=0&&v>0)crossings.push(t-v*(t-b.times[j-1])/(v-u));
    for(const key of ['pairDipole','dipole'])assert(Math.abs(b[key][j]+reversed[key][j])<1e-8);
   }
   const measured=(crossings.at(-1)-crossings[0])/(crossings.length-1);
   const period=2*Math.PI*24.188843265864/(b.energies[1]-b.energies[0]);
   assert(crossings.length>=7&&Math.abs(measured-period)<.1);
   console.log('PASS 1g-2u period in as',measured,period);
   b.flux.forEach(([l,r],j)=>{
     const [rl,rr]=reversed.flux[j];
     assert(Math.abs(l-rr)+Math.abs(r-rl)<1e-9);
   });
 }
 if(c===3 && e===0)assert(b.flux.every(([l,r])=>Math.abs(l)+Math.abs(r)<1e-12));
 console.log('PASS',c,w,e,b.ion,b.frames.length,'loss',b.loss.at(-1));
}

const weak=run({c:3,w:50,e:.0444},()=>{});
const [l,r]=weak.flux.at(-1);
assert(Math.abs(l/(l+r)-.706281)<.0001);
console.log('PASS weak pulse',weak.ion,l/(l+r));
