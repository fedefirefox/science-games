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
 assert(b.frames.every((f,j)=>f.length===1282&&f.every(Number.isFinite)&&(!j||b.times[j]>b.times[j-1])));
 console.log('PASS',c,w,e,b.ion,b.frames.length);
}
