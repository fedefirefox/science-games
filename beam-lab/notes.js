function show(title,html){
  set('dialogTitle',title);set('content',html);$('dialog').showModal();$('dialog').scrollTop=0;
}
$('dialog').querySelector('button').onclick=()=>$('dialog').close();
$('dialog').onclick=ev=>{if(ev.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(ev.clientY<r.top||ev.clientY>r.bottom||ev.clientX<r.left||ev.clientX>r.right)$('dialog').close()}};
$('allStates').onclick=()=>{
 const a=s.answer;if(!a)return;
 show('Final state populations','<p>Case '+s.c+' · '+duration(s.c,s.w)+' · '+fmt(s.e)+' a.u. · '+(a.direct?'Direct TDSE propagation':'Scan')+'</p><p>States are ordered by energy. Each percentage refers to the entire initial population.</p><table><thead><tr><th>State</th><th>Parity</th><th>Probability</th><th>Share</th></tr></thead><tbody>'+
  a.bound.map((v,i)=>'<tr><td>'+stateLabel(i)+'</td><td>'+(i%2?'Odd':'Even')+'</td><td>'+v.toPrecision(5)+'</td><td>'+pct(v)+'</td></tr>').join('')+
  '<tr><td>Ionized</td><td></td><td>'+a.p.toPrecision(5)+'</td><td>'+pct(a.p)+'</td></tr></tbody></table><p class="small">Very small values depend on the finite grid and propagation time. Values near numerical zero have no reliable relative precision.</p>');
};
const orderInfo='<p>The effective order is the local slope of the ionization curve on logarithmic axes, at fixed pulse shape.</p><div class="eq">k<sub>eff</sub> = d ln P<sub>ion</sub> / d ln I<sub>eq</sub></div><p>Near 2, a small 1% increase in intensity gives about a 2% relative increase in yield. A slope near zero accompanies saturation. This derivative alone cannot identify a photon count or a unique microscopic pathway.</p><p>We differentiate a shape-preserving cubic interpolant through the TDSE samples in log–log coordinates. The derivative depends on sample spacing, especially near the scan limits and where the spatial grid changes.</p>';
$('slopeHelp').onclick=()=>show('Reading the effective order',orderInfo);
$('methods').onclick=()=>show('Model & methods',`
<p><b>Strong Matter–Matter Interaction Driven by Attosecond Relativistic Electron Beams</b><br>F. Vismarra et al. · Interactive companion to Figs. 2–4 and Secs. S.3 and S.5.</p>
<p><a class="paper" target="_blank" rel="noopener" href="https://arxiv.org/abs/2612.25693">Read the paper on arXiv</a></p>
<h3>Flight and controls</h3>
<p>Choose a profile with 1, 2 or 3. Drag the 3D view to orbit, scroll to zoom, or use the camera buttons. Press Space to launch. Skip flight goes straight to the calculation. Escape cancels a flight. The background animation starts paused if your device requests reduced motion.</p>
<p>Color encodes the peak number density I<sub>pk</sub> / (2πσᵣ²ec) on a clipped logarithmic scale. The 10 GeV bunch, its trails and the gas encounter are visual guides. Particle sizes, longitudinal and transverse scales, and flight time are exaggerated independently. The gas colors illustrate the response at one radius. They are not a gas-volume average or a simulation of secondary trajectories.</p>
<p>Drag on the field map to select radius and time. The color scale follows the global maximum by default. Lock it to compare pulse strengths. Brighter values above a locked maximum saturate. Changing offset switches to fixed charge.</p>
<h3>Three reference profiles</h3>
<p>Each profile button restores the corresponding manuscript parameters. A duration change holds the local field fixed in Peak field mode and the total bunch charge fixed in Bunch charge mode. The mixed profile holds the 8.33 fs pedestal fixed and varies the spike. Both are centered at zero.</p>
<table><tr><th>Case</th><th>Peak field</th><th>Charge</th><th>Ionized</th></tr><tr><td>1 · Pedestal</td><td>0.125 a.u.</td><td>298 pC</td><td>7.40%</td></tr><tr><td>2 · Mixed</td><td>0.25 a.u.</td><td>184 pC</td><td>19.96%</td></tr><tr><td>3 · Spike</td><td>0.25 a.u.</td><td>7.15 pC</td><td>9.82%</td></tr></table>
<h3>From charge to local field</h3>
<p>For a round Gaussian beam in the ultrarelativistic current-slice approximation, u = rᵦ / σᵣ. The field magnitude peaks at u ≈ 1.5852. The reference rms width is 14.14 μm. Choosing Peak field resets this geometry. The duration is the field or current FWHM.</p>
<div class="eq">|Eᵣ| = Z₀ Iₚₖ (1 − exp(−u²/2)) / (2π σᵣ u)</div>
<p>Each current component is Gaussian. Its area is its peak current times 1.06447 times its FWHM. The 30/70 mixture splits the peak current, so most charge is in the long pedestal. The intensity axis is I<sub>eq</sub> = ε₀c E²<sub>pk</sub> / 2, an optical equivalent. It does not describe beam power density.</p>
<p>This model neglects finite-energy corrections, fluctuations and individual collisions. Near the axis the mean field vanishes and this description can fail. Extreme combinations of charge, duration and focus are illustrative, with no machine feasibility check.</p>
<h3>Atomic response</h3>
<div class="eq">H = −½ ∂²/∂x² − 1/√(x² + a²) + x Eᵣ(t)</div>
<p>Midpoint Crank–Nicolson propagation uses a soft-core ground state calibrated to Iₚ = 0.903724377 a.u., a ±280 a.u. box, and absorbing edges. We project onto all 29 negative-energy grid eigenstates after the field. P<sub>ion</sub> = 1 − Σ |⟨n|ψ⟩|². The 1D levels have even (g) or odd (u) parity. This model omits electron correlation and double ionization.</p>
<h3>Numerical checks</h3>
<p>The three reference yields agree with the manuscript calculations. Other durations are exploratory. At 0.25 a.u. for the isolated 50 as spike, refining the grid and halving the time step changed ionization from 1.90% to 1.95% (about 2.4% relative). At 300 as the corresponding change was 33.89% to 33.94%. These checks do not establish accuracy across the whole scan.</p>
<h3>Exploring the scan</h3>
<p>Drag either response graph to inspect intensity without changing the shot. Choose Use setting to return to the beam controls with the scanned field. Use the arrow keys to visit calculated samples. The circles show TDSE results. The scan includes new durations beyond the three reference cases. The scan curves interpolate log probability against log intensity. The first launch of each setup solves the TDSE directly, including between samples. The scan derivative is unavailable below the sampled range. The CSV includes the direct shot followed by the calculated scan at the same waveform. The slider on the scan reads the interpolant, which can differ slightly from an off-grid shot.</p>
<h3>Wavefunction movie</h3><p>The upper panel shows the evolving wavefunction. The lower panel maps log₁₀ |ψ|² for positions from −80 to +80 a.u. over the displayed time window, with time increasing downwards. Scrub the image vertically or drag the playback control. Frames are sampled more often around a short spike. Use the clock for physical time. The fields are evaluated at the atom. After the 100 as spike the movie includes extra field-free propagation to see the outgoing packet. The final probabilities always use the full calculation window, independent of playback.</p>
<h3>Effective order</h3>`+orderInfo+`
<h3>Dyson comparison</h3><p>For the isolated 100 as spike, the first-order curve scales as E². Opposite parity of the first and second orders removes their integrated interference, so adding the second-order amplitude contributes a term proportional to E⁴. The curves use the CII reference and the continuum projections from Fig. 3(c) at 0.25 a.u. The truncated prediction can exceed unity and is then omitted.</p>`);
$('export').onclick=()=>{
  const {c,w,sigma,u,e,curve}=s;
  const rows=[['row','source','case','pedestal_fs','spike_as','pedestal_peak_fraction','charge_pC','peak_current_kA','sigma_r_um','offset_in_sigma','field_au','field_GVm','Ieq_W_cm2','Pion','k_eff','Pexcited_bound',...Array.from({length:29},(_,i)=>'P_'+stateLabel(i))]];
  function append(label,f,q,k){
    const a=label==='selection'?s.answer:curve.at(f,true);
    rows.push([label,a.direct?'direct_TDSE':'sample',c,c===3?0:(c===1?w:M.long)/1000,c===1?0:w,M.weights(c),q??'',k??'',sigma,u,f,f*M.au,M.intensity(f),a?.p??'',a?.k??'',a?sum(a.bound.slice(1)):'',...(a?a.bound:Array(29).fill(''))]);
  }
  append('selection',e,s.q,s.k);
  for(const [f] of curve.rows){
    const k=u?M.required(f,sigma,u):null;
    append('scan',f,k===null?null:M.charge(k,c,w),k);
  }
  const url=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download='TDSE-case'+c+'-'+Math.round(w)+'as.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
};
