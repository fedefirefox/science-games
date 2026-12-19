'use strict';
// The database stores [field, ionization, ...29 bound probabilities] by shape and FWHM.
const M = (() => {
  const au = 514.220674763, SI = 3.5094455277316284e16, impedance = 376.730313668;
  const peakU=1.585201065244513, sigma=20/Math.SQRT2, long=8331.309778092246;
  const gaussArea=Math.sqrt(Math.PI/(4*Math.log(2)));
  const radial=u=>u===0 ? 0 : -Math.expm1(-u*u/2)/u;
  const weights=c=>c===1?1:c===2?.3:0;
  const meanWidth=(c,w)=>c===2?.30*long+.70*w:w;
  const current=(q,c,w)=>1000*q/(gaussArea*meanWidth(c,w)); // pC, as -> kA
  const charge=(k,c,w)=>k*gaussArea*meanWidth(c,w)/1000;
  const field=(k,s,u)=>k*impedance*radial(u)/(2*Math.PI*s*au);
  const required=(e,s,u)=>2*Math.PI*s*au*e/(impedance*radial(u));
  const envelope=(t,w)=>Math.exp(-4*Math.LN2*(t/w)**2);
  const waveform=(t,c,w)=>c===2?.30*envelope(t,long)+.70*envelope(t,w):envelope(t,w);
  const intensity=e=>SI*e**2;
  function edge(h0,h1,a,b) {
    const slope=((2*h0+h1)*a-h0*b)/(h0+h1);
    if(slope*a<=0)return 0;
    return a*b<0&&Math.abs(slope)>3*Math.abs(a)?3*a:slope;
  }
  // Shape-preserving cubic Hermite interpolation of ln P versus ln I.
  // Its analytic derivative is k_eff. The slopes use the PCHIP convention.
  function curve(rows){
    const x=rows.map(r=>2*Math.log(r[0])),y=rows.map(r=>Math.log(r[1])),n=x.length;
    const h=x.slice(1).map((z,i)=>z-x[i]),d=h.map((z,i)=>(y[i+1]-y[i])/z);
    const m=[edge(h[0],h[1],d[0],d[1])];
    for(let j=1;j<n-1;j++){
      const a=2*h[j]+h[j-1],b=h[j]+2*h[j-1];
      m.push(d[j-1]*d[j]<=0?0:(a+b)/(a/d[j-1]+b/d[j]));
    }
    m.push(edge(h.at(-1),h.at(-2),d.at(-1),d.at(-2)));
    const min=rows[0][0],max=rows.at(-1)[0];
    function at(e,states=false){
      if(!(e>=min-1e-12&&e<=max+1e-12))return null;
      const u=2*Math.log(Math.min(max,Math.max(min,e)));
      let j=0;
      while(j<n-2&&u>x[j+1])j++;
      const t=(u-x[j])/h[j],a=m[j],b=3*d[j]-2*a-m[j+1],c=m[j]+m[j+1]-2*d[j];
      const p=Math.min(1,Math.exp(y[j]+h[j]*t*(a+t*(b+t*c))));
      const k=a+t*(2*b+3*t*c);
      const result={p,k,exact:Math.min(t,1-t)<1e-8,edge:e<=min+1e-10||e>=max-1e-10};
      if(states){
        const bound=rows[j].slice(2).map((v,i)=>(1-t)*v+t*rows[j+1][i+2]);
        const total=bound.reduce((acc,v)=>acc+v,0);
        result.bound=bound.map(v=>total>0?v*(1-p)/total:0);
      }
      return result;
    }
    return {min,max,rows,at};
  }
  const perturbative=e=>{
    const r=(e/.25)**2, first=.0016143602318872*r;
    return [first,.001614358228397922*r+.03513039924665977*r*r];
  };
  return {au,SI,peakU,sigma,long,radial,weights,current,charge,field,required,waveform,intensity,curve,perturbative};
})();

