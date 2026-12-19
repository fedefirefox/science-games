// Node only, no package installation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const {M,SCANS}=new Function(read('data.js')+'\n'+read('physics.js')+'\nreturn {M,SCANS}')();
let closure=0,samples=0,slopes=0,curves=0;
const close=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
for(const c of [1,2,3]){
  const e=c===1?.125:.25;
  const [w,rows]=SCANS[c][2];
  const v=M.curve(rows).at(e,true);
  const q=M.charge(M.required(e,M.sigma,M.peakU),c,w);
  assert(v.exact);
  close(v.p,[0,.0739696425517133,.19963612772783421,.09817245133634291][c],1e-8);
  close(q,[0,298,184,7.15][c],c===3?.01:.6);
  console.log({c,w,e,q,p:v.p,k:v.k,ground:v.bound[0],first:v.bound[1]});
  for(const [width,table] of SCANS[c]){
    curves++;
    const curve=M.curve(table);
    assert(!curve.at(curve.min-.0001)&&!curve.at(curve.max+.0001));
    close(M.waveform(0,c,width),1);
    if(c!==2)close(M.waveform(width/2,c,width),.5);
    for(const row of table){
      samples++;
      const x=row[0],r=curve.at(x,true);
      assert(r.exact && row.length===31);
      close(r.p,row[1]);
      for(let j=0;j<29;j++)close(r.bound[j],row[j+2],2e-9);
      closure=Math.max(closure,Math.abs(row.slice(1).reduce((a,b)=>a+b)-1));
      for(const u of [.5,M.peakU,3,6]){
        const I=M.required(x,12,u),charge=M.charge(I,c,width);
        close(M.field(M.current(charge,c,width),12,u),x);
      }
    }
    for(let i=1;i<401;i++){
      const f=curve.min*(curve.max/curve.min)**(i/401);
      const a=curve.at(f,true),h=1e-6;
      assert(a.p>=0&&a.p<=1&&a.bound.every(p=>p>=0&&p<=1));
      close(a.bound.reduce((v,b)=>v+b,0)+a.p,1);
      const k=(Math.log(curve.at(f*Math.exp(h)).p)-Math.log(curve.at(f*Math.exp(-h)).p))/(4*h);
      close(k,a.k,1e-4);slopes++;
    }
  }
}
close(M.field(67,14,0),0);
close(M.perturbative(.5)[1],.5685438208601628);
assert(samples===537&&curves===19&&closure<2e-9);
console.log('PASS',{samples,curves,closure,slopes});
