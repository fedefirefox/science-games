# Beam Lab · Electron-beam ionization

**[Launch Beam Lab](https://fedefirefox.github.io/science-games/beam-lab/)** · [Read the paper on arXiv](https://arxiv.org/abs/2612.25693)

Interactive companion to F. Vismarra et al., *Strong Matter–Matter Interaction Driven by Attosecond Relativistic Electron Beams*, arXiv:2612.25693 (2026). This experiment follows the helium-calibrated 1D model. The extra pulse-duration scans are exploratory.

## Try it

Start with the [pedestal](https://fedefirefox.github.io/science-games/beam-lab/?profile=pedestal), [mixed bunch](https://fedefirefox.github.io/science-games/beam-lab/?profile=mixed) or [isolated spike](https://fedefirefox.github.io/science-games/beam-lab/?profile=spike).

1. Drag to orbit, scroll to zoom or select the on-axis camera. Adjust charge, duration and transverse size. The bunch changes shape and color with its peak number density.
2. Check the time trace and field map. Drag the map to choose the target radius and probe time. Lock the scale for comparisons. The mixed waveform has a separate spike zoom.
3. Press **Launch beam** or Space. A camera tracks the bunch into a gas jet while a worker solves the time-dependent Schrödinger equation. Skip the flight or use Escape to cancel.
4. Scrub through the density movie and the position–time map. Inspect the real and imaginary parts, zoom, save a frame, inspect all 29 bound states or download the shot and scan as CSV.
5. **Repeat shot** repeats the flight and reuses the identical solution. **Beam settings** restores the previous controls. **Start over** brings back the isolated reference spike. The shot log compares up to 30 shots during the session.
6. Try 50 as and 200 as at the same charge, then try them at the same peak field. The two controls hold different quantities fixed.

## What is calculated

The scene uses perspective projection of 3D particles with a moving camera. The illustrative beamline and gas jet use compressed length and time scales. The spike is stretched and oversampled in the 3D scene to make the two time scales visible. The colors encode the peak electron number density, Iₚₖ/(2πσᵣ²ec), on a clipped logarithmic scale. The signal is the response of one model atom at the specified radius. It is not a volume-integrated yield.

The worker in [solver.js](solver.js) propagates a complex wavefunction using the same discretization, durations and absorbing potential as [scan.py](model/scan.py). It obtains field-free eigenvectors by inverse iteration at precomputed energies for each grid. After the pulse, projection onto the 29 negative-energy states gives the final populations. A short isolated spike has extra field-free frames for playback after projection. Differential time sampling resolves the narrow spike and the clock gives physical time. The upper trace defaults to linear probability density on one fixed scale for the whole shot. The map below uses uniform physical time with an eight-decade logarithmic color scale by default. Both scale controls are independent. The default map covers ±80 a.u. Use Full box + CAP to see both absorbers, or Use linear map to compare the two wings on one linear scale with a clipped bound core.

### Oscillating dipole and the cat

The top-left linear density trace starts at ±12 a.u. to show the core oscillating. The lower log density map starts at ±80 a.u. The gold time trace uses the complex field-free bound amplitudes from the same shot. Click the dipole control to switch from the 1g–2u cross term to the whole bound coordinate moment. Both use the unnormalized convention dᵦ = ⟨ψᵦ|x|ψᵦ⟩. The electron's electric dipole is −dᵦ in atomic units. Drag along either time axis to seek. The sign reversal and 260.43 as beat period are covered in the propagation tests.

Music starts with the first gesture. The speaker button mutes all audio. At least 15% excited bound probability with a surviving ground component triggers a brief victory tune and the [original animated cat](https://fedefirefox.github.io/federico.vismarra.myquantumreality/) before playback. This is a game threshold on the initial population. The simulation evolves a pure state. Measured populations alone would not certify coherence.

### Reproduction limits

The JavaScript port uses the length-gauge soft-core Hamiltonian with +xE(t) and a quartic absorber of strength 2 a.u. beyond |x| = 200 in a ±280 a.u. box. The project's archived Figure 3 intensity scan used 1024 interior points in ±140 a.u., onset 100.8, strength 0.010, and 20 negative-energy levels. A separate archived reference movie used a velocity-gauge Fourier split operator in ±600 a.u. with onset 540. The app implements neither original code path verbatim. It does not fetch results from arXiv.

For an isolated Gaussian with 100 as FWHM, a rerun of the original scan preset at exactly 0.25 a.u. gave 0.098168414 compared with 0.098172451 here. At the original sample r/σᵣ = 1.5 (0.249432393 a.u.), the original gave 0.097383128 and the browser gave 0.097387102. The difference between fields matters. These values are for regression tests. Spatial convergence limits their precision.

The direction readout uses the signed midpoint probability current integrated at the links nearest ±30 a.u. By discrete continuity their sum equals the decrease of the interior norm. They include any returning density and extended bound states. Shares refer to positive net outward flow at finite time. They are not asymptotic branching fractions. CAP loss uses the norm deficit on the full grid at the displayed time. Final ionization uses the complement of the bound projection and includes continuum norm still on the grid.

Run `python model/verify_direction.py` with NumPy and SciPy for an independent DST split-step check. At 100 as and 0.25 a.u., the outward left share at +2.4 fs is 99.9874% on the browser grid and 99.9868% with twice the spatial resolution and half the time step. The projected ionization changes from 9.8173% to 9.9157%. The 50 as, 0.0444 a.u. test gives a much smaller left share of about 70.6%. A unipolar electric field does not require strictly one-sided emission.

An independent test compares browser results with stored Python calculations, including a point between scan samples. The bottom response curves use a precomputed field scan. Dragging the scan changes only its inspection cursor until **Use setting** is selected.

## Offline

Open [index.html](index.html) with the accompanying scripts and stylesheet. Run `python model/bundle.py` in this folder to create a standalone offline HTML copy. No third-party libraries, sign-in or remote calculation service are needed to run the lab.

## Reference checks

| Case | Profile | Peak in a.u. | Peak in kA | Charge in pC | 1D ionization |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | 8.3313 fs pedestal | 0.125 | 33.60 | 297.95 | 0.07396964 |
| 2 | 30% pedestal + 70% 100 as spike | 0.250 | 67.19 | 183.78 | 0.19963613 |
| 3 | 100 as spike | 0.250 | 67.19 | 7.15 | 0.09817245 |

The percentages in Case 2 refer to peak current. The two Gaussians are centered at the same time. The reference beam has 10 GeV energy, transverse rms width 20/√2 μm and radial offset 1.585201065 σᵣ. Charge is the time integral of the current. The calculation uses the ultrarelativistic current-slice approximation and the round Gaussian transverse field. Variations in focus do not model final-focus optics, energy spread, beam feasibility or shot noise.

## Calculation and scope

- The 537 independent runs cover five pedestal widths at 29 fields each, seven mixed profiles at 26 fields each, and seven isolated spikes at 30 fields each. The pedestal spans approximately 4.17–12.50 fs. Spike widths are 50, 75, 100, 125, 150, 200 and 300 as. In a mixture the pedestal always has its reference width.
- The length-gauge 1D single-active-electron Hamiltonian has potential −1/√(x²+a²) + x E(t). The soft core is calibrated on each grid to a ground-state binding energy of 0.903724377 a.u. The box extends to ±280 a.u. A quartic absorber begins at |x| = 200 a.u. and reaches 2 a.u. at either edge.
- The midpoint Crank–Nicolson step uses the analytical field. Propagation covers ±8 standard deviations of the widest Gaussian. The maximum time step is 0.04 a.u. on the pedestal and 0.004 a.u. within ±8 spike standard deviations. There are 2049 interior points at baseline. Cases 1 and 2 above their respective reference fields use 8193 points. Case 3 at and above 0.5 a.u. uses 6149 points and half time steps.
- Ionization is absorber loss plus the residual norm outside all 29 bound states. It equals one minus the final bound population up to numerical closure. The maximum absolute closure error before rounding was 1.41 × 10⁻¹² or less. This verifies accounting, not spatial convergence. Real helium, correlation and double ionization are beyond this model.
- The bundled data store the width in attoseconds and rows of peak field in atomic units, ionization and 29 bound-state probabilities ordered by increasing energy. The browser interpolates ln P against ln I with a monotone piecewise cubic Hermite interpolant. The effective order is the analytic derivative of this interpolant. Endpoints use one-sided slopes. Each launched shot uses direct propagation, including between scan points. The scan curves stop at the sampled limits. Below the lowest field, the shot remains available with a precision warning. Shots above the highest field are disabled until the parameters are adjusted.
- The interpolated derivative is sensitive to field spacing and grid changes. Very small excited populations are especially sensitive to the grid and propagation window. The added scan has selected checks only. See [model/validation.json](model/validation.json) for off-grid calculations and two refined-grid comparisons.
- For Case 3 at 100 as the first-order CII reference is 0.0016143602318872 at 0.25 a.u. The combined Dyson curve uses continuum Gram diagonal elements 0.001614358228397922 and 0.03513039924665977 from the manuscript calculation, scaled by the squared and fourth powers of the field ratio. Cross terms vanish by parity. The two computations of first order agree to plotting accuracy. The unbounded truncated curve is omitted where it exceeds unity.

## Reproduce and test

Python 3.11+ with NumPy and SciPy is needed only to regenerate the data. Node.js runs the dependency-free browser-math tests. The development run used Python 3.14, NumPy 2.4.2 and SciPy 1.17.0.

```sh
python model/scan.py --check --workers 1
python model/scan.py --workers 4
python model/verify.py
node model/test.cjs
node model/test-render.cjs
node model/test-propagation.cjs
python model/bundle.py
```

Use one worker on systems without multiprocessing support. Per-run results are cached in `.cache/`. Choose a clean `--cache` directory after changing the physics. The full scan rewrites `data.js`. The tests check all stored samples, charge-to-field round trips, the published reference yields, the Dyson comparison and 7600 derivative values against finite differences. No PDFs or personal machine paths are required.
