"""Spot-check between-sample interpolation and the two outer spike durations."""
from scan import solve, LONG
import json
from pathlib import Path
from scipy.interpolate import PchipInterpolator
import numpy as np

root=Path(__file__).resolve().parents[1]
table=json.loads((root/'data.js').read_text().split('=',1)[1].strip().rstrip(';'))
results=[]
for c,w,e,n,r in [(3,100,.15,2049,1),(2,100,.155,2049,1),(1,LONG,.1175,2049,1),
                  (3,50,.25,4097,2),(3,300,.25,4097,2)]:
    scan=next(np.asarray(rows) for width,rows in table[str(c)] if abs(w-width)<1.e-6)
    interp=PchipInterpolator(2*np.log(scan[:,0]),np.log(scan[:,1]))
    p=float(np.exp(interp(2*np.log(e))))
    out=solve(c,w,e,n,r)
    row=dict(case=c,width_as=w,E_au=e,grid=n,step_refinement=r,app=p,direct=out['ion'],
             relative_difference=(p-out['ion'])/out['ion'],norm_error=out['closure'])
    print(row,flush=True)
    results.append(row)
(root/'model'/'validation.json').write_text(json.dumps(results,indent=2)+'\n')
