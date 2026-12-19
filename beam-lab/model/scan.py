"""Rebuild the browser table from the 1D single-active-electron model.
Python 3.11+, NumPy, SciPy. Execution is resumable in the requested cache.
"""
import os
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[key]='1'
from concurrent.futures import ProcessPoolExecutor
from contextlib import nullcontext
from functools import lru_cache
from pathlib import Path
import argparse, json, time, math
import numpy as np
from scipy.linalg import eigh_tridiagonal
from scipy.linalg.lapack import zgtsv
from scipy.optimize import brentq

TAU=24.188843265864  # as
IP=.903724377
LONG=8331.309778092246  # as
SPIKES=[50,75,100,125,150,200,300]
PED=[LONG*.5,LONG*.75,LONG,LONG*1.25,LONG*1.5]
LIMIT=280.
SHORT_FIELDS=[.01,.014,.02,.028,.04,.055,.07,.085,.10,.115,.125,.14,.16,.18,.20,.225,.25,.275,.30,.335,.375,.42,.46,.5,.56,.625,.70,.80,.9,1.]
MIX_FIELDS=[.01,.016,.025,.035,.05,.065,.08,.095,.11,.125,.145,.17,.195,.22,.25,.275,.30,.34,.385,.43,.465,.5,.56,.65,.8,1.]
PED_FIELDS=[.05,.055,.06,.065,.07,.075,.08,.085,.09,.095,.10,.105,.11,.115,.12,.125,.13,.135,.14,.15,.16,.17,.185,.20,.225,.25,.3,.4,.5]
FIELDS={1:PED_FIELDS,2:MIX_FIELDS,3:SHORT_FIELDS}
WIDTHS={1:PED,2:SPIKES,3:SPIKES}

@lru_cache(None)
def atom(n):
    dx=2*LIMIT/(n+1)
    x=np.arange(1,n+1)*dx-LIMIT
    off=np.full(n-1,-.5/dx**2)
    def diag(a):
        return 1/dx**2-1/np.sqrt(x*x+a*a)
    def energy(a):
        return eigh_tridiagonal(diag(a),off,select='i',select_range=(0,0),eigvals_only=True)[0]
    a=brentq(lambda a:energy(a)+IP,.5,.9,xtol=1e-13)
    en,v=eigh_tridiagonal(diag(a),off,select='v',select_range=(-2.,0.),tol=1e-13)
    assert len(en)==29 and np.max(abs(v[::-1,:]-v*(-1)**np.arange(len(en))))<1.e-7
    cap=2.*(np.maximum(abs(x)-200.,0)/80.)**4
    return a,x,en,v,diag(a)-1j*cap,off[0],cap

def intervals(case,width):
    unit=TAU*math.sqrt(8*math.log(2))
    l=(width if case==1 else LONG)/unit
    s=width/unit
    if case==1:
        return [(-8*l,8*l,.04,l,s)]
    if case==3:
        return [(-8*s,8*s,.004,l,s)]
    return [(-8*l,-8*s,.04,l,s),(-8*s,8*s,.004,l,s),(8*s,8*l,.04,l,s)]

def grid(case,width,e):
    if case==1 and e>.125 or case==2 and e>.25:
        return 8193,1
    if case==3 and e>=.5:
        return 6149,2
    return 2049,1

def solve(case,width,e,n,ref):
    """Midpoint CN. Solve for (psi_next + psi)/2 to avoid a second matrix multiply."""
    a,x,en,v,h,off,cap=atom(n)
    p=v[:,0].astype(complex)
    absorbed=0.
    count=0
    for lo,hi,step,l,s in intervals(case,width):
        m=math.ceil((hi-lo)*ref/step)
        count+=m
        dt=(hi-lo)/m
        times=lo+(np.arange(m)+.5)*dt
        frac={1:1,2:.30,3:0}[case]
        field=e*(frac*np.exp(-.5*(times/l)**2)+(1-frac)*np.exp(-.5*(times/s)**2))
        main=1+.5j*dt*h
        shift=.5j*dt*x
        side=np.full(n-1,.5j*dt*off)
        for f in field:
            d=main+f*shift
            _,_,_,mid,info=zgtsv(side.copy(),d,side.copy(),p,overwrite_dl=1,overwrite_d=1,overwrite_du=1,overwrite_b=0)
            if info: raise ArithmeticError(info)
            absorbed+=2*dt*np.dot(cap,mid.real**2+mid.imag**2)
            p=2*mid-p
    c=v.T@p
    bound=abs(c)**2
    nonbound=p-v@c
    ion=absorbed+np.vdot(nonbound,nonbound).real
    closure=abs(ion+sum(bound)-1)
    assert closure<3e-9 and ion>=0.,(closure,ion)
    return dict(case=case,width=width,E=e,n=n,ref=ref,steps=count,soft=a,ion=ion,
                bound=bound.tolist(),closure=closure)

def task(arg):
    case,width,e,cache=arg
    n,r=grid(case,width,e)
    filename=cache/f'{case}_{width:.4f}_{e:.5f}_{n}_{r}.json'
    if not filename.exists():
        out=solve(case,width,e,n,r)
        filename.write_text(json.dumps(out))
    return json.loads(filename.read_text())

def jobs():
    priority=[(1,LONG,.125),(2,100,.25),(3,100,.25)]
    ordered=[(c,w,e) for w in [100,LONG,75,150,50,200,125,300,*[p for p in PED if p!=LONG]]
             for c in [3,2,1] if w in WIDTHS[c] for e in FIELDS[c]]
    return list(dict.fromkeys(priority+ordered))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--cache',type=Path,default=Path('.cache'))
    ap.add_argument('--workers',type=int,default=4)
    ap.add_argument('--check',action='store_true')
    opt=ap.parse_args()
    opt.cache.mkdir(parents=True,exist_ok=True)
    todo=jobs()[:3] if opt.check else jobs()
    t=time.monotonic()
    with (ProcessPoolExecutor(max_workers=opt.workers) if opt.workers>1 else nullcontext()) as pool:
        runs=list()
        dispatch=pool.map if pool else map
        for i,v in enumerate(dispatch(task,[(*j,opt.cache) for j in todo])):
            runs.append(v)
            if i<3 or i%10==9 or i==len(todo)-1:
                print(f"{i+1} / {len(todo)} in {time.monotonic()-t:.1f} s",v['case'],v['width'],v['E'],v['ion'],flush=True)
    np.testing.assert_allclose([v['ion'] for v in runs[:3]],[.0739696,.199636,.09817245134],atol=5.e-7,rtol=0.)
    if opt.check:return
    table={}
    for case in [1,2,3]:
        table[case]=[]
        for w in WIDTHS[case]:
            rows=sorted([r for r in runs if r['case']==case and r['width']==w],key=lambda r:r['E'])
            assert [r['E'] for r in rows]==FIELDS[case]
            table[case].append([w,[[r['E'],float('%.10g'%min(1,r['ion'])),*[float('%.9g'%p) for p in r['bound']]] for r in rows]])
    out=Path(__file__).resolve().parent.parent/'data.js'
    out.write_text('const SCANS='+json.dumps(table,separators=(',',':'))+';\n')
    print('Max raw closure error',max(r['closure'] for r in runs))
if __name__=='__main__':main()
