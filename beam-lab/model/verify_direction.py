"""Check isolated spikes with Strang splitting and a discrete sine transform.

The reference integrator shares the finite-difference Hamiltonian and Dirichlet
box with the app. It uses no Thomas solve, CN step or current formula. It
measures the probability outside two surfaces and adds absorber loss by side.
"""
import numpy as np
from scipy.fft import dst
from scan import TAU, atom


def independent(w, peak, n=2049, step=.004):
    soft, x, _, v, _, _, cap = atom(n)
    dx = 560 / (n+1)
    v0 = -1/np.sqrt(x*x+soft**2)
    kinetic = (1-np.cos(np.pi*np.arange(1,n+1)/(n+1)))/dx**2
    psi = v[:, 0].astype(complex)
    sigma = w / (TAU*np.sqrt(8*np.log(2)))
    start, stop, final = -8*sigma, 8*sigma, 2400/TAU
    side = n//2 - round(30/dx+.5) + 1
    absorbed = np.zeros(2)
    loss_index = np.flatnonzero(x < -200)
    def region():
        return np.array([np.vdot(a,a).real for a in (psi[:side],psi[-side:])])
    initial = region()
    for a,b,max_dt in [(start,stop,step),(stop,final,step*3)]:
        count = int(np.ceil((b-a)/max_dt))
        dt = (b-a)/count
        free = np.exp(-1j*dt*kinetic)
        loss = -np.expm1(-dt*cap[loss_index])
        def potential_half(half):
            nonlocal psi
            for j,p in enumerate((psi,psi[::-1])):
                absorbed[j] += np.dot(loss, abs(p[loss_index])**2)
            psi *= half
        for t in a+(np.arange(count)+.5)*dt:
            field = peak*np.exp(-.5*(t/sigma)**2) if t<stop else 0.
            half = np.exp(-.5j*dt*(v0+field*x-1j*cap))
            potential_half(half)
            psi = dst(free*dst(psi,type=1,norm='ortho'),type=1,norm='ortho')
            potential_half(half)
        if a==start:
            ion = 1-np.sum(abs(v.T@psi)**2)
    assert abs(np.vdot(psi,psi).real+sum(absorbed)-1)<2e-9
    return np.r_[ion,region()+absorbed-initial]


if __name__ == '__main__':
    for w,e in [(100,.25),(50,.0444)]:
        for n,step in [(2049,.004),(4099,.002)]:
            p,l,r = independent(w,e,n,step)
            print(f'{w} as, E={e}, n={n}: Pion={p:.11g} left={l:.11g} right={r:.11g} '
                  f'left fraction={l/(l+r):.7%}',flush=True)

