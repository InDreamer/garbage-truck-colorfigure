/* painter's order, labels, scene assembly */
let sLo, sHi;
function projSpan(poly, nx, ny){
  sLo = Infinity; sHi = -Infinity;
  for (let i = 0; i < poly.length; i++){ const d = poly[i][0]*nx+poly[i][1]*ny; if (d<sLo) sLo = d; if (d>sHi) sHi = d; }
}
const projectionAxes = poly => poly.map((p, i) => { const q = poly[(i+1)%poly.length], nx = q[1]-p[1], ny = p[0]-q[0]; projSpan(poly, nx, ny); return { nx, ny, min:sLo, max:sHi, eps:.05*(hypot(nx,ny)||1) }; });
function sepAxis(axes, poly){
  for (let i = 0; i < axes.length; i++){ const a = axes[i]; projSpan(poly, a.nx, a.ny); if (a.max <= sLo+a.eps || sHi <= a.min+a.eps) return true; }
  return false;
}
const polysOverlap = (A, B, aA = projectionAxes(A), aB = projectionAxes(B)) => !sepAxis(aA, B) && !sepAxis(aB, A);
function planeOrder(p, q){
  if (!p.planes) return 0; let best = null, bm = -1e9;
  for (const [n, d] of p.planes){ let mn = 1e9; for (const v of q.pts){ const t = dot(n,v)-d; if (t<mn) mn = t; } if (mn>bm){ bm = mn; best = n; } }
  return bm < -.08 ? 0 : dot(best,CAM_V) > 0 ? -1 : 1;
}
const RAY = { t0:0, t1:0 }, GAP = { gap:NaN, clear:0, area:0 }, ORDER_STATS = { pairs:0, tiebreak:0, dropped:0 };
function rayTable(p){
  const pl = p.planes, m = new Float64Array(pl.length*4);
  for (let i = 0; i < pl.length; i++){ const n = pl[i][0]; m[4*i] = dot(n,CAM_R); m[4*i+1] = dot(n,CAM_D); m[4*i+2] = dot(n,CAM_V); m[4*i+3] = pl[i][1]; }
  return m;
}
function rayHit(m, a, b){
  let t0 = -Infinity, t1 = Infinity;
  for (let i = 0; i < m.length; i += 4){ const num = m[i+3]-a*m[i]-b*m[i+1], s = m[i+2]; if (s>1e-9) t1 = min(t1,num/s); else if (s<-1e-9) t0 = max(t0,num/s); else if (num<0) return false; }
  return t0 <= t1+1e-7 && (RAY.t0 = t0, RAY.t1 = t1, true);
}
function clipConvex(S, C){
  let out = S;
  for (let i = 0; i < C.length && out.length; i++){
    const a = C[i], b = C[(i+1)%C.length], ex = b[0]-a[0], ey = b[1]-a[1], sd = p => ex*(p[1]-a[1])-ey*(p[0]-a[0]), inp = out; out = [];
    for (let j = 0; j < inp.length; j++){
      const p = inp[j], q = inp[(j+1)%inp.length], sp = sd(p), sq = sd(q);
      if (sp >= 0) out.push(p);
      if ((sp>=0) !== (sq>=0)){ const t = sp/(sp-sq); out.push([lerp(p[0],q[0],t), lerp(p[1],q[1],t)]); }
    }
  }
  return out;
}
function frontGap(p, q, s0){
  GAP.gap = NaN; GAP.clear = 0; GAP.area = 0;
  const poly = clipConvex(p.hl, q.hl); if (poly.length < 3 || !p.planes || !q.planes) return NaN;
  p.rt = p.rt || rayTable(p); q.rt = q.rt || rayTable(q);
  const m = [0,0];
  for (let k = 0; k < poly.length; k++){ const a = poly[k], b = poly[(k+1)%poly.length]; GAP.area += a[0]*b[1]-b[0]*a[1]; m[0] += a[0]; m[1] += a[1]; }
  GAP.area = abs(GAP.area)/2; m[0] /= poly.length; m[1] /= poly.length;
  let sum = 0, wsum = 0, clear = Infinity;
  for (let k = -1; k < poly.length; k += max(1, ceil(poly.length/4))){
    const x = k<0?m[0]:lerp(m[0],poly[k][0],.6), y = k<0?m[1]:lerp(m[1],poly[k][1],.6), a = (x-s0[0])/CAM_K, b = (y-s0[1])/CAM_K;
    if (!rayHit(p.rt,a,b)) continue; const pf = RAY.t1, pb = RAY.t0;
    if (!rayHit(q.rt,a,b)) continue;
    const w = k<0?2:1; sum += w*(pf-RAY.t1); wsum += w; clear = min(clear, max(RAY.t0-pf, pb-RAY.t1));
  }
  return wsum ? (GAP.clear = clear, GAP.gap = sum/wsum) : NaN;
}
let PAIR_W = 0;
function pairOrder(p, q, s0){
  let r = sepOrder(p, q);
  if (r){ PAIR_W = (min(p.sb[2],q.sb[2])-max(p.sb[0],q.sb[0]))*(min(p.sb[3],q.sb[3])-max(p.sb[1],q.sb[1]))*.5+1e-3; return r; }
  const g = frontGap(p, q, s0); PAIR_W = (GAP.clear>0?1:.25)*GAP.area+1e-3;
  if (abs(g) > .08) return g>0?1:-1;
  r = planeOrder(p,q) || -planeOrder(q,p); if (r){ PAIR_W = .02; return r; }
  if (p.rank !== q.rank){ PAIR_W = .01; return p.rank<q.rank?-1:1; }
  ORDER_STATS.tiebreak++; PAIR_W = .001; return p.i>q.i?1:-1;
}

/* Fast zero-alloc typed-array scratch buffers for orderParts */
const _OS = {
  capN: 0, capE: 0, capH: 0, capP: 0, seenGen: 0, rtGen: 0,
  tmpX: new Float64Array(128), tmpY: new Float64Array(128), tmpI: new Int32Array(128),
  loI: new Int32Array(128), upI: new Int32Array(128),
  cAx: new Float64Array(64), cAy: new Float64Array(64), cBx: new Float64Array(64), cBy: new Float64Array(64),
  cnt0: new Int32Array(256), cnt1: new Int32Array(256), cnt2: new Int32Array(256), cnt3: new Int32Array(256),
  violA: new Int32Array(256), violB: new Int32Array(256),
};
function _osGrowN(n){
  if (n <= _OS.capN) return;
  const c = max(n + 64, _OS.capN * 2); _OS.capN = c;
  _OS.sb0 = new Float64Array(c); _OS.sb1 = new Float64Array(c); _OS.sb2 = new Float64Array(c); _OS.sb3 = new Float64Array(c);
  _OS.dp = new Float64Array(c);
  _OS.a0l = new Float64Array(c); _OS.a0h = new Float64Array(c); _OS.a1l = new Float64Array(c); _OS.a1h = new Float64Array(c); _OS.a2l = new Float64Array(c); _OS.a2h = new Float64Array(c);
  _OS.hlOff = new Int32Array(c); _OS.hlLen = new Int32Array(c);
  _OS.cAx0 = new Float64Array(c); _OS.cAy0 = new Float64Array(c); _OS.cA0l = new Float64Array(c); _OS.cA0h = new Float64Array(c); _OS.cA0e = new Float64Array(c);
  _OS.cAx1 = new Float64Array(c); _OS.cAy1 = new Float64Array(c); _OS.cA1l = new Float64Array(c); _OS.cA1h = new Float64Array(c); _OS.cA1e = new Float64Array(c);
  _OS.cRx = new Float64Array(c); _OS.cRy = new Float64Array(c); _OS.cRu = new Float64Array(c); _OS.cRv = new Float64Array(c);
  _OS.seen = new Int32Array(c); _OS.rtG = new Int32Array(c);
  _OS.F = new Int32Array(c); _OS.B = new Int32Array(c); _OS.Lbuf = new Int32Array(c); _OS.Sbuf = new Int32Array(c);
}
function _osGrowE(ne){
  if (ne <= _OS.capE) return;
  const c = max(ne + 1024, _OS.capE * 2, 8192); _OS.capE = c;
  const growI = a => { const b = new Int32Array(c); if (a) b.set(a); return b; };
  const growU = a => { const b = new Uint32Array(c); if (a) b.set(a); return b; };
  _OS.EA = growI(_OS.EA); _OS.EB = growI(_OS.EB); _OS.EW = growU(_OS.EW);
  _OS.nF = new Int32Array(c); _OS.nB = new Int32Array(c);
  _OS.sTmp = new Int32Array(c); _OS.sOut = new Int32Array(c);
}
function _osGrowH(h){
  if (h <= _OS.capH) return;
  const c = max(h + 512, _OS.capH * 2, 4096); _OS.capH = c;
  const g = a => { const b = new Float64Array(c); if (a) b.set(a); return b; };
  _OS.hlX = g(_OS.hlX); _OS.hlY = g(_OS.hlY);
  _OS.axNx = g(_OS.axNx); _OS.axNy = g(_OS.axNy); _OS.axMin = g(_OS.axMin); _OS.axMax = g(_OS.axMax); _OS.axEps = g(_OS.axEps);
}
function _osGrowP(totPl4){
  if (totPl4 <= _OS.capP) return;
  _OS.capP = max(totPl4 + 512, _OS.capP * 2);
  _OS.rtBuf = new Float64Array(_OS.capP);
}

function _buildMeta(ps){
  const n = ps.length;
  const b0x = new Float64Array(n), b0y = new Float64Array(n), b0z = new Float64Array(n);
  const b1x = new Float64Array(n), b1y = new Float64Array(n), b1z = new Float64Array(n);
  const cx = new Float64Array(n), cy = new Float64Array(n), cz = new Float64Array(n);
  const hx = new Float64Array(n), hy = new Float64Array(n), hz = new Float64Array(n);
  const kind = new Uint8Array(n), seg = new Int32Array(n).fill(-1), rank = new Int32Array(n);
  const cyl = new Float64Array(n * 14);
  let totPts = 0, totPl = 0, maxR2 = 0;
  let gb0x = 1e9, gb0y = 1e9, gb0z = 1e9, gb1x = -1e9, gb1y = -1e9, gb1z = -1e9;
  for (let i = 0; i < n; i++){
    const p = ps[i], b = p.box;
    const x0 = b[0][0], y0 = b[0][1], z0 = b[0][2], x1 = b[1][0], y1 = b[1][1], z1 = b[1][2];
    b0x[i]=x0; b0y[i]=y0; b0z[i]=z0; b1x[i]=x1; b1y[i]=y1; b1z[i]=z1;
    if (x0 < gb0x) gb0x = x0; if (y0 < gb0y) gb0y = y0; if (z0 < gb0z) gb0z = z0;
    if (x1 > gb1x) gb1x = x1; if (y1 > gb1y) gb1y = y1; if (z1 > gb1z) gb1z = z1;
    cx[i]=(x0+x1)*.5; cy[i]=(y0+y1)*.5; cz[i]=(z0+z1)*.5;
    hx[i]=(x1-x0)*.5; hy[i]=(y1-y0)*.5; hz[i]=(z1-z0)*.5;
    const rr = (cx[i]-RC[0])**2 + (cy[i]-RC[1])**2 + (cz[i]-RCZ)**2;
    if (rr > maxR2) maxR2 = rr;
    if (p.seg !== undefined) seg[i] = p.seg;
    rank[i] = p.rank || 0;
    totPts += p.pts.length;
    if (p.planes) totPl += p.planes.length;
    if (p._cyl){
      kind[i] = 2;
      const c = p._cyl, o = i * 14;
      for (let k = 0; k < 14; k++) cyl[o+k] = c[k];
    } else if (p.pts.length === 8 && p.planes && p.planes.length === 6){
      let aa = 1;
      for (let k = 0; k < 6; k++){ const nr = p.planes[k][0]; if (abs(nr[0])<.9999 && abs(nr[1])<.9999 && abs(nr[2])<.9999){ aa = 0; break; } }
      kind[i] = aa;
    }
  }
  const flatPts = new Float64Array(totPts * 3), ptOff = new Int32Array(n), ptLen = new Int32Array(n);
  const flatPl = new Float64Array(totPl * 4), plOff = new Int32Array(n), plLen = new Int32Array(n);
  let po = 0, plo = 0;
  for (let i = 0; i < n; i++){
    const p = ps[i], pts = p.pts;
    ptOff[i] = po; ptLen[i] = pts.length;
    for (let k = 0; k < pts.length; k++){ const v = pts[k]; flatPts[po++]=v[0]; flatPts[po++]=v[1]; flatPts[po++]=v[2]; }
    plOff[i] = plo; plLen[i] = p.planes ? p.planes.length : 0;
    if (p.planes) for (let k = 0; k < p.planes.length; k++){ const pl = p.planes[k], nr = pl[0]; flatPl[plo++]=nr[0]; flatPl[plo++]=nr[1]; flatPl[plo++]=nr[2]; flatPl[plo++]=pl[1]; }
  }
  // Find all 3D-AABB overlapping pairs once (X sweep)
  const xIdx = new Int32Array(n); for (let i = 0; i < n; i++) xIdx[i] = i;
  xIdx.sort((a, b) => b0x[a] - b0x[b]);
  const hA = [], hB = [], hR = [];
  for (let ii = 0; ii < n; ii++){
    const i = xIdx[ii], x1 = b1x[i], y0 = b0y[i], y1 = b1y[i], z0 = b0z[i], z1 = b1z[i], si = seg[i];
    for (let jj = ii + 1; jj < n; jj++){
      const j = xIdx[jj];
      if (b0x[j] >= x1 - 1e-6) break;
      if (y1 <= b0y[j] + 1e-6 || b1y[j] <= y0 + 1e-6 || z1 <= b0z[j] + 1e-6 || b1z[j] <= z0 + 1e-6) continue;
      if (si >= 0 && si === seg[j] && (i - j === 1 || j - i === 1)) continue;
      hA.push(i < j ? i : j); hB.push(i < j ? j : i);
      hR.push(hypot(hx[i]+hx[j], hy[i]+hy[j], hz[i]+hz[j]) + 1);
    }
  }
  const nHard = hA.length, idx = new Int32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  return {
    n, b0x, b0y, b0z, b1x, b1y, b1z, cx, cy, cz, hx, hy, hz, kind, seg, rank, cyl,
    gcx: (gb0x+gb1x)*.5, gcy: (gb0y+gb1y)*.5, gcz: (gb0z+gb1z)*.5,
    ghx: (gb1x-gb0x)*.5, ghy: (gb1y-gb0y)*.5, ghz: (gb1z-gb0z)*.5,
    flatPts, ptOff, ptLen, flatPl, plOff, plLen, totPl4: totPl * 4,
    hardA: Int32Array.from(hA), hardB: Int32Array.from(hB), hardR: Float64Array.from(hR), hardGap: new Float64Array(nHard), nHard,
    idx, hasLast: false, lastOct: -1, lastVx: 0, lastVy: 0, lastVz: 0, lastRx: NaN, lastRy: 0, lastRz: 0, lastDx: 0, lastDy: 0, lastDz: 0, lastOx: 0, lastOy: 0,
    ord: new Int32Array(n), seq: new Int32Array(n), hF: new Int32Array(n), hB: new Int32Array(n), nF: null, nB: null, EA: null, EB: null, ne: 0,
    dropH: new Int32Array(1024), lastOut: new Array(n), lastPairs: 0, lastTie: 0, lastDrop: 0, sbAll: [0,0,0,0]
  };
}

function _dropHas(h, key){
  let p = (key * 2654435761 >>> 22) & 1023;
  while (true){ const v = h[p]; if (v === 0) return false; if (v === key) return true; p = (p + 1) & 1023; }
}
function _dropAdd(h, key){
  let p = (key * 2654435761 >>> 22) & 1023;
  for (let t = 0; t < 64; t++){ const v = h[p]; if (v === 0 || v === key){ h[p] = key; return; } p = (p + 1) & 1023; }
}

function _ensureRt(m, i, curRtG, rx0, ry0, rz0, dx0, dy0, dz0, vx, vy, vz){
  const rtG = _OS.rtG;
  if (rtG[i] === curRtG) return;
  rtG[i] = curRtG;
  const flatPl = m.flatPl, rtBuf = _OS.rtBuf, off = m.plOff[i], len = m.plLen[i];
  for (let k = 0; k < len; k++){
    const o = off + k * 4, nx = flatPl[o], ny = flatPl[o+1], nz = flatPl[o+2];
    rtBuf[o] = nx*rx0 + ny*ry0 + nz*rz0;
    rtBuf[o+1] = nx*dx0 + ny*dy0 + nz*dz0;
    rtBuf[o+2] = nx*vx + ny*vy + nz*vz;
    rtBuf[o+3] = flatPl[o+3];
  }
}

function _orderFastZ(ps, m, vx, vy, vz, rx, ry, rz, dx, dy, dz, ox, oy){
  const n = m.n, cx = m.cx, cy = m.cy, cz = m.cz;
  const dp = _OS.dp, seq = m.seq, out = m.lastOut;
  const sx = rx*m.gcx+ry*m.gcy+rz*m.gcz+ox, sy = dx*m.gcx+dy*m.gcy+dz*m.gcz+oy;
  const ex = abs(rx)*m.ghx+abs(ry)*m.ghy+abs(rz)*m.ghz, ey = abs(dx)*m.ghx+abs(dy)*m.ghy+abs(dz)*m.ghz;
  const sba = m.sbAll; sba[0]=sx-ex; sba[1]=sy-ey; sba[2]=sx+ex; sba[3]=sy+ey;
  for (let i = 0; i < n; i++) dp[i] = cx[i]*vx + cy[i]*vy + cz[i]*vz;
  const cold = !m.hasLast;
  if (cold) for (let i = 0; i < n; i++) seq[i] = i;
  let swapped = cold;
  for (let k = 1; k < n; k++){
    const ki = seq[k], kv = dp[ki];
    let j = k - 1;
    if (dp[seq[j]] > kv){
      swapped = true;
      while (j >= 0 && dp[seq[j]] > kv){ seq[j+1] = seq[j]; j--; }
      seq[j+1] = ki;
    }
  }
  if (swapped) for (let k = 0; k < n; k++) out[k] = ps[seq[k]];
  m.hasLast = true; m.lastRx = rx; m.lastRy = ry; m.lastRz = rz; m.lastDx = dx; m.lastDy = dy; m.lastDz = dz; m.lastOx = ox; m.lastOy = oy;
  return out;
}

function orderParts(ps){
  const n = ps.length;
  ORDER_STATS.pairs = ORDER_STATS.tiebreak = ORDER_STATS.dropped = 0;
  if (n <= 12) return _orderSmall(ps);
  let m = ps._m;
  if (!m || m.n !== n) m = ps._m = _buildMeta(ps);
  const rx0 = CAM_R[0], ry0 = CAM_R[1], rz0 = CAM_R[2], dx0 = CAM_D[0], dy0 = CAM_D[1], dz0 = CAM_D[2], vx = CAM_V[0], vy = CAM_V[1], vz = CAM_V[2];
  const rx = CAM_K * rx0, ry = CAM_K * ry0, rz = CAM_K * rz0, dx = CAM_K * dx0, dy = CAM_K * dy0, dz = CAM_K * dz0;
  const ox = (RC[0]-RC[1])*C + OX - (rx*RC[0] + ry*RC[1] + rz*RCZ);
  const oy = (RC[0]+RC[1])*S - RCZ + OY - (dx*RC[0] + dy*RC[1] + dz*RCZ);
  if (m.hasLast && m.lastRx === rx && m.lastRy === ry && m.lastRz === rz && m.lastDx === dx && m.lastDy === dy && m.lastDz === dz && m.lastOx === ox && m.lastOy === oy){
    ORDER_STATS.pairs = m.lastPairs; ORDER_STATS.tiebreak = m.lastTie; ORDER_STATS.dropped = m.lastDrop;
    return m.lastOut;
  }
  _osGrowN(n);
  if (ps._noHl) return _orderFastZ(ps, m, vx, vy, vz, rx, ry, rz, dx, dy, dz, ox, oy);
  return _orderFull(ps, m, rx0, ry0, rz0, dx0, dy0, dz0, vx, vy, vz, rx, ry, rz, dx, dy, dz, ox, oy);
}

function _orderSmall(ps){
  const n = ps.length;
  if (n <= 1){ if (n === 1){ const p = ps[0]; p.i = 0; p.hl = hull(p.pts.map(q => P(...q))); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for (const q of p.hl){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; } p.sb=[x0,y0,x1,y1]; p.dp=depthOf(boxMid(p.box)); } return ps.slice(); }
  const s0 = P(0,0,0);
  for (let i = 0; i < n; i++){
    const p = ps[i]; p.i = i; p.hl = hull(p.pts.map(q => P(...q)));
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for (const q of p.hl){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
    p.sb = [x0,y0,x1,y1]; p.dp = depthOf(boxMid(p.box)); p.axes = projectionAxes(p.hl); p.rt = null;
  }
  const EA = [], EB = [], EW = [];
  for (let i = 0; i < n; i++) for (let j = i+1; j < n; j++){
    const p = ps[i], q = ps[j];
    if (p.sb[2]<=q.sb[0]||q.sb[2]<=p.sb[0]||p.sb[3]<=q.sb[1]||q.sb[3]<=p.sb[1]||!polysOverlap(p.hl,q.hl,p.axes,q.axes)) continue;
    const r = pairOrder(p, q, s0); ORDER_STATS.pairs++; EA.push(r<0?i:j); EB.push(r<0?j:i); EW.push(PAIR_W);
  }
  const ne = EW.length, key = Float64Array.from(EW, (w,e) => floor(min(w*64,1e9))*1048576+e).sort();
  const seq = [...ps.keys()].sort((i,j) => ps[i].dp-ps[j].dp || i-j), ord = new Int32Array(n), hF = new Int32Array(n).fill(-1), hB = new Int32Array(n).fill(-1), nF = new Int32Array(ne), nB = new Int32Array(ne), seen = new Uint8Array(n);
  seq.forEach((u,k) => ord[u] = k);
  for (let k = ne-1; k >= 0; k--){
    const e = key[k]%1048576, x = EA[e], y = EB[e];
    if (ord[x] > ord[y]){
      const lb = ord[y], ub = ord[x], F = [y], B = [x]; seen[y] = 1;
      const walk = (arr, hd, nx, to, ok, chk) => { for (let t = 0; t < arr.length; t++) for (let a = hd[arr[t]]; a >= 0; a = nx[a]){ const v = to[a]; if (chk && v===x) return true; if (!seen[v] && ok(ord[v])){ seen[v] = 1; arr.push(v); } } };
      const cyc = walk(F, hF, nF, EB, o => o < ub, 1);
      if (!cyc){ seen[x] = 1; walk(B, hB, nB, EA, o => o > lb); }
      for (const u of [...F, ...B]) seen[u] = 0;
      if (cyc){ ORDER_STATS.dropped++; continue; }
      const L = [...B.sort((a,b)=>ord[a]-ord[b]), ...F.sort((a,b)=>ord[a]-ord[b])], slots = L.map(u=>ord[u]).sort((a,b)=>a-b);
      L.forEach((u,t) => { ord[u] = slots[t]; seq[slots[t]] = u; });
    }
    nF[e] = hF[x]; hF[x] = e; nB[e] = hB[y]; hB[y] = e;
  }
  return seq.map(i => ps[i]);
}

function _orderFull(ps, m, rx0, ry0, rz0, dx0, dy0, dz0, vx, vy, vz, rx, ry, rz, dx, dy, dz, ox, oy){
  const n = ps.length, oct = (vx >= 0 ? 1 : 0) | (vy >= 0 ? 2 : 0) | (vz >= 0 ? 4 : 0);
  _osGrowP(m.totPl4);
  const { b0x, b0y, b0z, b1x, b1y, b1z, cx, cy, cz, hx, hy, hz, kind, seg, rank, cyl, flatPts, ptOff, ptLen, flatPl, plOff, plLen, idx } = m;
  const { sb0, sb1, sb2, sb3, dp, a0l, a0h, a1l, a1h, a2l, a2h, hlOff, hlLen, tmpX, tmpY, tmpI, loI, upI, cAx, cAy, cBx, cBy, rtBuf, rtG, seen, F, B, Lbuf, Sbuf } = _OS;
  const arx = abs(rx), ary = abs(ry), arz = abs(rz), adx = abs(dx), ady = abs(dy), adz = abs(dz);
  const vxP = vx >= 0 ? -1 : 1, vyP = vy >= 0 ? -1 : 1, vzP = vz >= 0 ? -1 : 1;
  const curRtG = ++_OS.rtGen;
  const wantHl = !ps._noHl;

  const ensureRt = i => {
    if (rtG[i] === curRtG) return;
    rtG[i] = curRtG;
    const off = plOff[i], len = plLen[i];
    for (let k = 0; k < len; k++){
      const o = off + k * 4, nx = flatPl[o], ny = flatPl[o+1], nz = flatPl[o+2];
      rtBuf[o] = nx*rx0 + ny*ry0 + nz*rz0;
      rtBuf[o+1] = nx*dx0 + ny*dy0 + nz*dz0;
      rtBuf[o+2] = nx*vx + ny*vy + nz*vz;
      rtBuf[o+3] = flatPl[o+3];
    }
  };

  // Full cold fastOrder (zero-allocation typed arrays + O(1)-support AA/Cyl SAT + radix sort + PK topo sort)
  const a0nx = -dx, a0ny = rx, eps0 = .05*(hypot(a0nx,a0ny)||1);
  const a1nx = -dy, a1ny = ry, eps1 = .05*(hypot(a1nx,a1ny)||1);
  const a2nx = -dz, a2ny = rz, eps2 = .05*(hypot(a2nx,a2ny)||1);
  const a0y = a0nx*ry+a0ny*dy, a0z = a0nx*rz+a0ny*dz, aa0y = abs(a0y), aa0z = abs(a0z);
  const a1x = a1nx*rx+a1ny*dx, a1z = a1nx*rz+a1ny*dz, aa1x = abs(a1x), aa1z = abs(a1z);
  const a2x = a2nx*rx+a2ny*dx, a2y = a2nx*ry+a2ny*dy, aa2x = abs(a2x), aa2y = abs(a2y);
  const cOx0 = a0nx*ox+a0ny*oy, cOx1 = a1nx*ox+a1ny*oy, cOx2 = a2nx*ox+a2ny*oy;

  let ho = 0;
  _osGrowH(m.flatPts.length / 3 + n * 2);
  let { hlX, hlY, axNx, axNy, axMin, axMax, axEps } = _OS;
  const { cAx0, cAy0, cA0l, cA0h, cA0e, cAx1, cAy1, cA1l, cA1h, cA1e } = _OS;

  const buildHull = i => {
    const po = ptOff[i], plen = ptLen[i];
    if (ho + plen + 2 > _OS.capH){ _osGrowH(ho + plen + 256); ({ hlX, hlY, axNx, axNy, axMin, axMax, axEps } = _OS); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k < plen; k++){
      const o = po + k * 3, px = rx*flatPts[o]+ry*flatPts[o+1]+rz*flatPts[o+2]+ox, py = dx*flatPts[o]+dy*flatPts[o+1]+dz*flatPts[o+2]+oy;
      tmpX[k] = px; tmpY[k] = py; tmpI[k] = k;
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
    sb0[i] = x0; sb1[i] = y0; sb2[i] = x1; sb3[i] = y1;
    for (let k = 1; k < plen; k++){
      const ki = tmpI[k], kx = tmpX[ki], ky = tmpY[ki]; let j = k - 1;
      while (j >= 0){ const ji = tmpI[j], jx = tmpX[ji]; if (jx < kx || (jx === kx && tmpY[ji] <= ky)) break; tmpI[j+1] = ji; j--; }
      tmpI[j+1] = ki;
    }
    let nl = 0, nu = 0;
    for (let k = 0; k < plen; k++){
      const pi = tmpI[k], px = tmpX[pi], py = tmpY[pi];
      while (nl >= 2 && (tmpX[loI[nl-1]]-tmpX[loI[nl-2]])*(py-tmpY[loI[nl-2]]) - (tmpY[loI[nl-1]]-tmpY[loI[nl-2]])*(px-tmpX[loI[nl-2]]) <= 0) nl--;
      loI[nl++] = pi;
    }
    for (let k = plen - 1; k >= 0; k--){
      const pi = tmpI[k], px = tmpX[pi], py = tmpY[pi];
      while (nu >= 2 && (tmpX[upI[nu-1]]-tmpX[upI[nu-2]])*(py-tmpY[upI[nu-2]]) - (tmpY[upI[nu-1]]-tmpY[upI[nu-2]])*(px-tmpX[upI[nu-2]]) <= 0) nu--;
      upI[nu++] = pi;
    }
    const hlen = nl + nu - 2;
    hlOff[i] = ho; hlLen[i] = hlen;
    for (let k = 0; k < nl - 1; k++){ hlX[ho+k] = tmpX[loI[k]]; hlY[ho+k] = tmpY[loI[k]]; }
    for (let k = 0; k < nu - 1; k++){ hlX[ho+nl-1+k] = tmpX[upI[k]]; hlY[ho+nl-1+k] = tmpY[upI[k]]; }
    for (let k = 0; k < hlen; k++){
      const k1 = (k + 1) % hlen, nx = hlY[ho+k1] - hlY[ho+k], ny = hlX[ho+k] - hlX[ho+k1];
      let lo = 1e18, hi = -1e18;
      for (let t = 0; t < hlen; t++){ const d = hlX[ho+t]*nx + hlY[ho+t]*ny; if (d < lo) lo = d; if (d > hi) hi = d; }
      axNx[ho+k] = nx; axNy[ho+k] = ny; axMin[ho+k] = lo; axMax[ho+k] = hi; axEps[ho+k] = .05*(hypot(nx, ny)||1);
    }
    ho += hlen;
  };

  for (let i = 0; i < n; i++){
    const p = ps[i]; p.i = i;
    dp[i] = cx[i]*vx + cy[i]*vy + cz[i]*vz; p.dp = dp[i];
    const kd = kind[i];
    if (kd === 1){
      const sx = rx*cx[i]+ry*cy[i]+rz*cz[i]+ox, sy = dx*cx[i]+dy*cy[i]+dz*cz[i]+oy;
      const ex = arx*hx[i]+ary*hy[i]+arz*hz[i], ey = adx*hx[i]+ady*hy[i]+adz*hz[i];
      sb0[i]=sx-ex; sb1[i]=sy-ey; sb2[i]=sx+ex; sb3[i]=sy+ey;
      const m0 = a0y*cy[i]+a0z*cz[i], e0 = aa0y*hy[i]+aa0z*hz[i]; a0l[i]=m0-e0; a0h[i]=m0+e0;
      const m1 = a1x*cx[i]+a1z*cz[i], e1 = aa1x*hx[i]+aa1z*hz[i]; a1l[i]=m1-e1; a1h[i]=m1+e1;
      const m2 = a2x*cx[i]+a2y*cy[i], e2 = aa2x*hx[i]+aa2y*hy[i]; a2l[i]=m2-e2; a2h[i]=m2+e2;
      hlOff[i] = -1; hlLen[i] = 0;
    } else if (kd === 2 && !wantHl){
      // O(1) analytical cylinder bounds + 2 principal axes (perp & parallel to projected cylinder axis)
      const o = i * 14, r = cyl[o+12], r1 = cyl[o+13];
      const ax = rx*cyl[o]+ry*cyl[o+1]+rz*cyl[o+2]+ox, ay = dx*cyl[o]+dy*cyl[o+1]+dz*cyl[o+2]+oy;
      const bx = rx*cyl[o+3]+ry*cyl[o+4]+rz*cyl[o+5]+ox, by = dx*cyl[o+3]+dy*cyl[o+4]+dz*cyl[o+5]+oy;
      const ur = cyl[o+6]*rx+cyl[o+7]*ry+cyl[o+8]*rz, vr = cyl[o+9]*rx+cyl[o+10]*ry+cyl[o+11]*rz;
      const ud = cyl[o+6]*dx+cyl[o+7]*dy+cyl[o+8]*dz, vd = cyl[o+9]*dx+cyl[o+10]*dy+cyl[o+11]*dz;
      const er = sqrt(ur*ur + vr*vr), ed = sqrt(ud*ud + vd*vd);
      const ax0 = ax - r*er, ax1 = ax + r*er, bx0 = bx - r1*er, bx1 = bx + r1*er;
      const ay0 = ay - r*ed, ay1 = ay + r*ed, by0 = by - r1*ed, by1 = by + r1*ed;
      sb0[i] = ax0<bx0?ax0:bx0; sb2[i] = ax1>bx1?ax1:bx1; sb1[i] = ay0<by0?ay0:by0; sb3[i] = ay1>by1?ay1:by1;
      // Axis 0: perpendicular to (bx-ax, by-ay); Axis 1: along (bx-ax, by-ay)
      let ex2 = bx - ax, ey2 = by - ay, el = hypot(ex2, ey2);
      if (el < 1e-6){ ex2 = 1; ey2 = 0; el = 1; } else { ex2 /= el; ey2 /= el; }
      const pnx = -ey2, pny = ex2;
      const projCyl = (nx, ny) => {
        const pu = nx*ur + ny*ud, pv = nx*vr + ny*vd, er2 = sqrt(pu*pu + pv*pv);
        const da = ax*nx + ay*ny, db = bx*nx + by*ny;
        return [min(da-r*er2, db-r1*er2), max(da+r*er2, db+r1*er2)];
      };
      cAx0[i]=pnx; cAy0[i]=pny; [cA0l[i], cA0h[i]] = projCyl(pnx, pny); cA0e[i] = .05;
      cAx1[i]=ex2; cAy1[i]=ey2; [cA1l[i], cA1h[i]] = projCyl(ex2, ey2); cA1e[i] = .05;
      // Also precompute 3 AA axes intervals for cylinder!
      const [l0, h0] = projCyl(a0nx, a0ny); a0l[i]=l0-cOx0; a0h[i]=h0-cOx0;
      const [l1, h1] = projCyl(a1nx, a1ny); a1l[i]=l1-cOx1; a1h[i]=h1-cOx1;
      const [l2, h2] = projCyl(a2nx, a2ny); a2l[i]=l2-cOx2; a2h[i]=h2-cOx2;
      hlOff[i] = -1; hlLen[i] = 0;
    } else {
      buildHull(i);
    }
    const psb = p.sb;
    if (psb){ psb[0]=sb0[i]; psb[1]=sb1[i]; psb[2]=sb2[i]; psb[3]=sb3[i]; } else p.sb = [sb0[i],sb1[i],sb2[i],sb3[i]];
    if (wantHl){
      if (hlOff[i] < 0) buildHull(i);
      const o = hlOff[i], len = hlLen[i], arr = new Array(len);
      for (let k = 0; k < len; k++) arr[k] = [hlX[o+k], hlY[o+k]];
      p.hl = arr;
    }
  }

  // Insertion sort idx by sb0
  for (let k = 1; k < n; k++){ const ki = idx[k], kv = sb0[ki]; let j = k - 1; while (j >= 0 && sb0[idx[j]] > kv){ idx[j+1] = idx[j]; j--; } idx[j+1] = ki; }

  const cylSpan = (i, nx, ny) => {
    const o = i * 14, r = cyl[o+12], r1 = cyl[o+13];
    const ax = rx*cyl[o]+ry*cyl[o+1]+rz*cyl[o+2]+ox, ay = dx*cyl[o]+dy*cyl[o+1]+dz*cyl[o+2]+oy;
    const bx = rx*cyl[o+3]+ry*cyl[o+4]+rz*cyl[o+5]+ox, by = dx*cyl[o+3]+dy*cyl[o+4]+dz*cyl[o+5]+oy;
    const wx = nx*rx+ny*dx, wy = nx*ry+ny*dy, wz = nx*rz+ny*dz;
    const pu = wx*cyl[o+6]+wy*cyl[o+7]+wz*cyl[o+8], pv = wx*cyl[o+9]+wy*cyl[o+10]+wz*cyl[o+11];
    const er = sqrt(pu*pu + pv*pv), da = ax*nx+ay*ny, db = bx*nx+by*ny;
    sLo = min(da-r*er, db-r1*er); sHi = max(da+r*er, db+r1*er);
  };

  _osGrowE(max(4096, n * 16));
  let { EA, EB, EW } = _OS, ne = 0;
  m.hardGap.fill(0);

  for (let ii = 0; ii < n; ii++){
    const i = idx[ii], p2 = sb2[i], p1 = sb1[i], p3 = sb3[i], pk = kind[i], pSeg = seg[i];
    const pb0x=b0x[i], pb1x=b1x[i], pb0y=b0y[i], pb1y=b1y[i], pb0z=b0z[i], pb1z=b1z[i];
    const pa0l=a0l[i], pa0h=a0h[i], pa1l=a1l[i], pa1h=a1h[i], pa2l=a2l[i], pa2h=a2h[i];
    for (let jj = ii + 1; jj < n; jj++){
      const j = idx[jj];
      if (sb0[j] >= p2) break;
      if (p3 <= sb1[j] || sb3[j] <= p1) continue;
      if (pSeg >= 0 && pSeg === seg[j] && (i - j === 1 || j - i === 1)) continue;
      const qk = kind[j];
      // Fast SAT overlap test
      if (pk === 1 && qk === 1){
        if (pa0h <= a0l[j]+eps0 || a0h[j] <= pa0l+eps0 || pa1h <= a1l[j]+eps1 || a1h[j] <= pa1l+eps1 || pa2h <= a2l[j]+eps2 || a2h[j] <= pa2l+eps2) continue;
      } else if (!wantHl && (pk === 1 || pk === 2) && (qk === 1 || qk === 2)){
        // Both AA or Cyl: check shared 3 AA axes first!
        if (pa0h <= a0l[j]+eps0 || a0h[j] <= pa0l+eps0 || pa1h <= a1l[j]+eps1 || a1h[j] <= pa1l+eps1 || pa2h <= a2l[j]+eps2 || a2h[j] <= pa2l+eps2) continue;
        // Check cylinder axes
        let sep = false;
        for (let pass = 0; pass < 2 && !sep; pass++){
          const c = pass === 0 ? i : j, o = pass === 0 ? j : i;
          if (kind[c] !== 2) continue;
          for (let ax = 0; ax < 2; ax++){
            const nx = ax ? cAx1[c] : cAx0[c], ny = ax ? cAy1[c] : cAy0[c];
            const lo = ax ? cA1l[c] : cA0l[c], hi = ax ? cA1h[c] : cA0h[c], ep = ax ? cA1e[c] : cA0e[c];
            if (kind[o] === 1){
              const wx = nx*rx+ny*dx, wy = nx*ry+ny*dy, wz = nx*rz+ny*dz;
              const cen = wx*cx[o]+wy*cy[o]+wz*cz[o]+nx*ox+ny*oy, ext = abs(wx)*hx[o]+abs(wy)*hy[o]+abs(wz)*hz[o];
              if (hi <= cen-ext+ep || cen+ext <= lo+ep){ sep = true; break; }
            } else {
              cylSpan(o, nx, ny);
              if (hi <= sLo+ep || sHi <= lo+ep){ sep = true; break; }
            }
          }
        }
        if (sep) continue;
      } else if (pk === 1 || qk === 1){
        const aa = pk === 1 ? i : j, na = pk === 1 ? j : i;
        if (hlOff[na] < 0) buildHull(na);
        const nhO = hlOff[na], nhL = hlLen[na];
        let lo = 1e18, hi = -1e18;
        for (let k = 0; k < nhL; k++){ const d = hlX[nhO+k]*a0nx+hlY[nhO+k]*a0ny-cOx0; if(d<lo)lo=d; if(d>hi)hi=d; }
        if (a0h[aa] <= lo+eps0 || hi <= a0l[aa]+eps0) continue;
        lo = 1e18; hi = -1e18;
        for (let k = 0; k < nhL; k++){ const d = hlX[nhO+k]*a1nx+hlY[nhO+k]*a1ny-cOx1; if(d<lo)lo=d; if(d>hi)hi=d; }
        if (a1h[aa] <= lo+eps1 || hi <= a1l[aa]+eps1) continue;
        lo = 1e18; hi = -1e18;
        for (let k = 0; k < nhL; k++){ const d = hlX[nhO+k]*a2nx+hlY[nhO+k]*a2ny-cOx2; if(d<lo)lo=d; if(d>hi)hi=d; }
        if (a2h[aa] <= lo+eps2 || hi <= a2l[aa]+eps2) continue;
        const cxa=cx[aa], cya=cy[aa], cza=cz[aa], hxa=hx[aa], hya=hy[aa], hza=hz[aa]; let sep = false;
        for (let k = 0; k < nhL; k++){
          const nx = axNx[nhO+k], ny = axNy[nhO+k], wx = nx*rx+ny*dx, wy = nx*ry+ny*dy, wz = nx*rz+ny*dz;
          const cen = wx*cxa+wy*cya+wz*cza+nx*ox+ny*oy, ext = abs(wx)*hxa+abs(wy)*hya+abs(wz)*hza;
          if (axMax[nhO+k] <= cen-ext+axEps[nhO+k] || cen+ext <= axMin[nhO+k]+axEps[nhO+k]){ sep = true; break; }
        }
        if (sep) continue;
      } else {
        if (hlOff[i] < 0) buildHull(i); if (hlOff[j] < 0) buildHull(j);
        const phO = hlOff[i], phL = hlLen[i], qhO = hlOff[j], qhL = hlLen[j];
        let sep = false;
        for (let k = 0; k < phL; k++){
          const nx = axNx[phO+k], ny = axNy[phO+k]; let lo = 1e18, hi = -1e18;
          for (let t = 0; t < qhL; t++){ const d = hlX[qhO+t]*nx+hlY[qhO+t]*ny; if(d<lo)lo=d; if(d>hi)hi=d; }
          if (axMax[phO+k] <= lo+axEps[phO+k] || hi <= axMin[phO+k]+axEps[phO+k]){ sep = true; break; }
        }
        if (sep) continue;
        for (let k = 0; k < qhL; k++){
          const nx = axNx[qhO+k], ny = axNy[qhO+k]; let lo = 1e18, hi = -1e18;
          for (let t = 0; t < phL; t++){ const d = hlX[phO+t]*nx+hlY[phO+t]*ny; if(d<lo)lo=d; if(d>hi)hi=d; }
          if (axMax[qhO+k] <= lo+axEps[qhO+k] || hi <= axMin[qhO+k]+axEps[qhO+k]){ sep = true; break; }
        }
        if (sep) continue;
      }

      // Pair order
      let r = 0, w = 0;
      if (pb1x <= b0x[j] + 1e-6) r = vxP;
      else if (b1x[j] <= pb0x + 1e-6) r = -vxP;
      else if (pb1y <= b0y[j] + 1e-6) r = vyP;
      else if (b1y[j] <= pb0y + 1e-6) r = -vyP;
      else if (pb1z <= b0z[j] + 1e-6) r = vzP;
      else if (b1z[j] <= pb0z + 1e-6) r = -vzP;

      if (r){
        w = ((p2<sb2[j]?p2:sb2[j])-(sb0[i]>sb0[j]?sb0[i]:sb0[j]))*((p3<sb3[j]?p3:sb3[j])-(p1>sb1[j]?p1:sb1[j]))*.5 + 1e-3;
      } else {
        // frontGap zero-alloc: try midpoint rayHit first if !wantHl, else full clipped polygon
        if (hlOff[i] < 0) buildHull(i); if (hlOff[j] < 0) buildHull(j);
        const po = hlOff[i], plen = hlLen[i], qo = hlOff[j], qlen = hlLen[j];
        let clen = plen;
        for (let k = 0; k < plen; k++){ cAx[k] = hlX[po+k]; cAy[k] = hlY[po+k]; }
        let srcX = cAx, srcY = cAy, dstX = cBx, dstY = cBy;
        for (let ci = 0; ci < qlen && clen > 0; ci++){
          const c1 = (ci + 1) % qlen, ax = hlX[qo+ci], ay = hlY[qo+ci], ex = hlX[qo+c1]-ax, ey = hlY[qo+c1]-ay;
          let olen = 0, px = srcX[0], py = srcY[0], sp = ex*(py-ay)-ey*(px-ax);
          for (let cj = 0; cj < clen; cj++){
            const nxt = (cj + 1) % clen, qx = srcX[nxt], qy = srcY[nxt], sq = ex*(qy-ay)-ey*(qx-ax);
            if (sp >= 0){ dstX[olen] = px; dstY[olen] = py; olen++; }
            if ((sp >= 0) !== (sq >= 0)){ const t = sp/(sp-sq); dstX[olen] = px+(qx-px)*t; dstY[olen] = py+(qy-py)*t; olen++; }
            px = qx; py = qy; sp = sq;
          }
          clen = olen; const tx = srcX; srcX = dstX; dstX = tx; const ty = srcY; srcY = dstY; dstY = ty;
        }
        let g = NaN, area = 0, clear = 0;
        if (clen >= 3 && plLen[i] && plLen[j]){
          ensureRt(i); ensureRt(j);
          let mx = 0, my = 0;
          for (let k = 0; k < clen; k++){ const k1 = (k+1)%clen; area += srcX[k]*srcY[k1]-srcX[k1]*srcY[k]; mx += srcX[k]; my += srcY[k]; }
          area = abs(area) * .5; mx /= clen; my /= clen;
          const step = clen > 4 ? ceil(clen / 4) : 1;
          let sum = 0, wsum = 0, clr = 1e18;
          const piO = plOff[i], piE = piO + plLen[i]*4, pjO = plOff[j], pjE = pjO + plLen[j]*4;
          for (let k = -1; k < clen; k += step){
            const sx = k < 0 ? mx : mx + (srcX[k]-mx)*.6, sy = k < 0 ? my : my + (srcY[k]-my)*.6;
            const a = (sx - ox) / CAM_K, b = (sy - oy) / CAM_K;
            let pt0 = -1e18, pt1 = 1e18, hit = true;
            for (let o = piO; o < piE; o += 4){
              const num = rtBuf[o+3]-a*rtBuf[o]-b*rtBuf[o+1], s = rtBuf[o+2];
              if (s > 1e-9){ const v = num/s; if (v < pt1) pt1 = v; } else if (s < -1e-9){ const v = num/s; if (v > pt0) pt0 = v; } else if (num < 0){ hit = false; break; }
            }
            if (!hit || pt0 > pt1 + 1e-7) continue;
            let qt0 = -1e18, qt1 = 1e18;
            for (let o = pjO; o < pjE; o += 4){
              const num = rtBuf[o+3]-a*rtBuf[o]-b*rtBuf[o+1], s = rtBuf[o+2];
              if (s > 1e-9){ const v = num/s; if (v < qt1) qt1 = v; } else if (s < -1e-9){ const v = num/s; if (v > qt0) qt0 = v; } else if (num < 0){ hit = false; break; }
            }
            if (!hit || qt0 > qt1 + 1e-7) continue;
            const wk = k < 0 ? 2 : 1; sum += wk * (pt1 - qt1); wsum += wk;
            const c1 = qt0 - pt1, c2 = pt0 - qt1, cm = c1 > c2 ? c1 : c2; if (cm < clr) clr = cm;
          }
          if (wsum){ clear = clr; g = sum / wsum; }
        }
        w = (clear > 0 ? 1 : .25) * area + 1e-3;
        if (abs(g) > .08) r = g > 0 ? 1 : -1;
        else {
          r = planeOrder(ps[i], ps[j]) || -planeOrder(ps[j], ps[i]);
          if (r) w = .02;
          else if (rank[i] !== rank[j]){ w = .01; r = rank[i] < rank[j] ? -1 : 1; }
          else { ORDER_STATS.tiebreak++; w = .001; r = i > j ? 1 : -1; }
        }
      }
      if (ne >= _OS.capE){ _osGrowE(ne * 2); ({ EA, EB, EW } = _OS); }
      EA[ne] = r < 0 ? i : j; EB[ne] = r < 0 ? j : i;
      EW[ne] = floor(min(w * 64, 1e9)) >>> 0;
      ne++; ORDER_STATS.pairs++;
    }
  }

  // Record hardGap margins for incremental path
  if (ps._noHl){
    const hA = m.hardA, hB = m.hardB, hG = m.hardGap, nHard = m.nHard;
    for (let k = 0; k < nHard; k++){
      const i = hA[k], j = hB[k];
      if (sb2[i] <= sb0[j] || sb2[j] <= sb0[i] || sb3[i] <= sb1[j] || sb3[j] <= sb1[i]) continue;
      const mx = ((sb0[i]>sb0[j]?sb0[i]:sb0[j]) + (sb2[i]<sb2[j]?sb2[i]:sb2[j])) * .5;
      const my = ((sb1[i]>sb1[j]?sb1[i]:sb1[j]) + (sb3[i]<sb3[j]?sb3[i]:sb3[j])) * .5;
      const a = (mx - ox) / CAM_K, b = (my - oy) / CAM_K;
      ensureRt(i); ensureRt(j);
      let pt0=-1e18, pt1=1e18, hit=true;
      for (let o = plOff[i], e = o + plLen[i]*4; o < e; o += 4){ const num=rtBuf[o+3]-a*rtBuf[o]-b*rtBuf[o+1], s=rtBuf[o+2]; if(s>1e-9){const v=num/s;if(v<pt1)pt1=v;}else if(s<-1e-9){const v=num/s;if(v>pt0)pt0=v;}else if(num<0){hit=false;break;} }
      if (!hit || pt0 > pt1 + 1e-7){ hG[k] = 1e9; continue; }
      let qt0=-1e18, qt1=1e18;
      for (let o = plOff[j], e = o + plLen[j]*4; o < e; o += 4){ const num=rtBuf[o+3]-a*rtBuf[o]-b*rtBuf[o+1], s=rtBuf[o+2]; if(s>1e-9){const v=num/s;if(v<qt1)qt1=v;}else if(s<-1e-9){const v=num/s;if(v>qt0)qt0=v;}else if(num<0){hit=false;break;} }
      if (!hit || qt0 > qt1 + 1e-7){ hG[k] = 1e9; continue; }
      hG[k] = pt1 - qt1;
    }
  }

  // LSB Radix sort edges by EW (stable, deterministic)
  const { cnt0, cnt1, cnt2, cnt3, sTmp, sOut, nF, nB } = _OS;
  cnt0.fill(0); cnt1.fill(0); cnt2.fill(0); cnt3.fill(0);
  for (let e = 0; e < ne; e++){ const v = EW[e]; cnt0[v&255]++; cnt1[(v>>>8)&255]++; cnt2[(v>>>16)&255]++; cnt3[(v>>>24)&255]++; sOut[e] = e; }
  let src = sOut, dst = sTmp;
  const cnts = [cnt0, cnt1, cnt2, cnt3];
  for (let pass = 0; pass < 4; pass++){
    const cnt = cnts[pass], sh = pass * 8;
    if (cnt[0] === ne) continue;
    let acc = 0; for (let b = 0; b < 256; b++){ const c = cnt[b]; cnt[b] = acc; acc += c; }
    for (let e = 0; e < ne; e++){ const id = src[e]; dst[cnt[(EW[id]>>>sh)&255]++] = id; }
    const t = src; src = dst; dst = t;
  }

  // Initial seq sorted by dp (ties broken by part index)
  const seq = m.seq, ord = m.ord, hF = m.hF, hB = m.hB;
  for (let i = 0; i < n; i++) seq[i] = i;
  for (let k = 1; k < n; k++){ const ki = seq[k], kv = dp[ki]; let j = k - 1; while (j >= 0 && dp[seq[j]] > kv){ seq[j+1] = seq[j]; j--; } seq[j+1] = ki; }
  for (let k = 0; k < n; k++){ ord[seq[k]] = k; hF[k] = -1; hB[k] = -1; }

  m.dropH.fill(0);
  for (let k = ne - 1; k >= 0; k--){
    const e = src[k], x = EA[e], y = EB[e];
    if (ord[x] > ord[y]){
      const lb = ord[y], ub = ord[x], sg = ++_OS.seenGen;
      let fLen = 1, bLen = 1, cyc = false;
      F[0] = y; seen[y] = sg;
      for (let t = 0; t < fLen; t++){
        for (let a = hF[F[t]]; a >= 0; a = nF[a]){
          const v = EB[a];
          if (v === x){ cyc = true; break; }
          if (seen[v] !== sg && ord[v] < ub){ seen[v] = sg; F[fLen++] = v; }
        }
        if (cyc) break;
      }
      if (cyc){ ORDER_STATS.dropped++; _dropAdd(m.dropH, (x << 12) + y + 1); continue; }
      B[0] = x; seen[x] = sg;
      for (let t = 0; t < bLen; t++){
        for (let a = hB[B[t]]; a >= 0; a = nB[a]){
          const v = EA[a];
          if (seen[v] !== sg && ord[v] > lb){ seen[v] = sg; B[bLen++] = v; }
        }
      }
      for (let a = 1; a < bLen; a++){ const u = B[a], ou = ord[u]; let j = a-1; while (j >= 0 && ord[B[j]] > ou){ B[j+1]=B[j]; j--; } B[j+1]=u; }
      for (let a = 1; a < fLen; a++){ const u = F[a], ou = ord[u]; let j = a-1; while (j >= 0 && ord[F[j]] > ou){ F[j+1]=F[j]; j--; } F[j+1]=u; }
      let lLen = 0;
      for (let a = 0; a < bLen; a++){ const u = B[a]; Lbuf[lLen] = u; Sbuf[lLen] = ord[u]; lLen++; }
      for (let a = 0; a < fLen; a++){ const u = F[a]; Lbuf[lLen] = u; Sbuf[lLen] = ord[u]; lLen++; }
      for (let a = 1; a < lLen; a++){ const sv = Sbuf[a]; let j = a-1; while (j >= 0 && Sbuf[j] > sv){ Sbuf[j+1]=Sbuf[j]; j--; } Sbuf[j+1]=sv; }
      for (let a = 0; a < lLen; a++){ const u = Lbuf[a], sl = Sbuf[a]; ord[u] = sl; seq[sl] = u; }
    }
    nF[e] = hF[x]; hF[x] = e; nB[e] = hB[y]; hB[y] = e;
  }

  // Snapshot DAG for incremental path on cached scenes
  if (ps._noHl){
    if (!m.nF || m.nF.length < ne){ m.nF = new Int32Array(ne); m.nB = new Int32Array(ne); m.EA = new Int32Array(ne); m.EB = new Int32Array(ne); }
    m.nF.set(nF.subarray(0, ne)); m.nB.set(nB.subarray(0, ne)); m.EA.set(EA.subarray(0, ne)); m.EB.set(EB.subarray(0, ne)); m.ne = ne;
    let g0 = 1e9, g1 = 1e9, g2 = -1e9, g3 = -1e9;
    for (let i = 0; i < n; i++){
      if (sb0[i] < g0) g0 = sb0[i]; if (sb1[i] < g1) g1 = sb1[i];
      if (sb2[i] > g2) g2 = sb2[i]; if (sb3[i] > g3) g3 = sb3[i];
    }
    const sba = m.sbAll; sba[0]=g0; sba[1]=g1; sba[2]=g2; sba[3]=g3;
  }
  const out = m.lastOut;
  for (let k = 0; k < n; k++) out[k] = ps[seq[k]];
  m.hasLast = true; m.lastOct = oct; m.lastVx = vx; m.lastVy = vy; m.lastVz = vz;
  m.lastRx = rx; m.lastRy = ry; m.lastRz = rz; m.lastDx = dx; m.lastDy = dy; m.lastDz = dz; m.lastOx = ox; m.lastOy = oy;
  m.lastPairs = ORDER_STATS.pairs; m.lastTie = ORDER_STATS.tiebreak; m.lastDrop = ORDER_STATS.dropped;
  return out;
}

const LFR = { k:'cab', c:'ch', b:'body', g:'gate', r:'carr', a:'arm', l:'lift' };
const LBL = [0,'k158,48,52','c148,31,28','c130,30,24','c112,25,17.6',`c${AX_R[1]},29,13`,'c60,33.6,19',`c${AX_F},48.2,15|0,12,0`,'b100,48,58','gs','be','b72,48,40|0,14,0','g20,49,58','b40.3,48.4,46','r2.6,36.6,17','a4.8,36,14','l6,39.4,19','l7,38.6,26','c121,29.8,19.6','c112,45,17','g28,51.6,31.5','c80,29.8,15.6','b128,51,34^0,12,4','g17,50.6,37^-10,10,0','g8.3,25,41.5^-14,0,0','g26.6,45,68^0,0,10'];
function lblPoint(n){
  const s = LBL[n], [a, b] = s.slice(1).split(/[|^]/);
  use(LFR[s[0]], n, b ? { [s.includes('|')?'pull':'xo']: b.split(',').map(Number) } : {});
  if (a === 's'){ const { Q } = packerGeo(GST); return wpt([Q[0]+9*slideU[0], YC, Q[1]+9*slideU[1]]); }
  return wpt(a === 'e' ? [GST.ej,46.8,54] : a.split(',').map(Number));
}
const ACT_MAP = { lift:[14,16], tip:[15,16], blade:[9], slide:[9], eject:[10], gate:[12] };
function activeParts(st){
  const a = new Set([...(ACT_MAP[st.act]||[]), ...(st.pump?[18,20,21]:[])]);
  if (st.pour>0 && st.pour<1) a.add(24); if ((st.hook>0&&st.hook<1)||(st.clamp>0&&st.clamp<1)) a.add(14);
  return a;
}
const lblW = (t, fs) => [...t].reduce((a, c) => a+(c.charCodeAt(0)>255?1.05:.62), 0)*fs + fs*3, stw = v => `style="stroke-width:${f(v)}px"`;
const pill = (cx, cy, w, h, bg, st, sw, colr, cr, num, nfs, text, fs, tc) => {
  const lx = cx-w/2, ch = lx+h/2;
  return `<rect x="${f(lx)}" y="${f(cy-h/2)}" width="${f(w)}" height="${f(h)}" rx="${f(h/2)}" fill="${bg}" stroke="${st}" ${stw(sw)}/><circle cx="${f(ch)}" cy="${f(cy)}" r="${f(cr)}" fill="${colr}"/><text x="${f(ch)}" y="${f(cy+fs*.34)}" font-size="${f(nfs)}" text-anchor="middle" fill="#fff">${num}</text><text x="${f(lx+h+fs*.38)}" y="${f(cy+fs*.36)}" font-size="${f(fs)}" fill="${tc}">${text}</text>`;
};

function labelLayer(items, title, Zp, kk, { x:vx, y:vy, width:vw, height:vh }){
  const ctm = $('fig').getScreenCTM(), fs = 8.6*kk, hgt = fs*1.85, gap = hgt+2.6*kk; let s = '';
  if (items.length){
    const xs = PARTS_SB, cx = (xs[0]+xs[2])/2, L = [], R = [];
    for (const it of items){ const [X, Y] = Zp(P(...it.w)); (X<cx?L:R).push({ ...it, X, Y, w: lblW(it.text, fs) }); }
    for (const [a, b, sd] of [[L,R,-1],[R,L,1]]) while (a.length > b.length+3){ a.sort((u,v)=>sd*(u.X-v.X)); b.push(a.shift()); }
    const top = { [-1]:vy+fs*1.2, [1]:vy+fs*1.2 }, bot = vy+vh-hgt;
    if (ctm){ const inv = ctm.inverse();
      for (const [el, sd, pad] of [[$('btns'),-1,14],[qs('.vset'),1,10]]) if (el){
        const r = el.getBoundingClientRect(), q = new DOMPoint(sd<0?r.right:r.left, r.bottom+pad).matrixTransform(inv); if (q.y>top[sd]) top[sd] = q.y+hgt/2; } }
    for (const [col, sd] of [[L,-1],[R,1]]){
      col.sort((a,b)=>a.Y-b.Y); let y = -1e9;
      for (const c of col){ c.py = max(c.Y, y+gap, top[sd]); y = c.py; }
      if (col.length && col.at(-1).py > bot){ let lim = bot; for (let i = col.length-1; i >= 0; i--){ col[i].py = min(col[i].py, lim); lim = col[i].py-gap; } }
      const maxW = max(0, ...col.map(c=>c.w)), edge = sd<0 ? max(vx+4*kk, xs[0]-14*kk-maxW) : min(vx+vw-4*kk-maxW, xs[2]+14*kk);
      for (const c of col){
        const { X, Y, py, w, n, on } = c, px = sd<0 ? edge+maxW-w/2 : edge+w/2, ex = px-sd*w/2, colr = SYSC[SYS_OF(n)], stc = on ? colr : INK;
        s += `<g class="${c.always?'tg2':'tag'}${on?' on':''}"><path d="M${f(X)} ${f(Y)}L${f(ex-sd*5*kk)} ${f(py)}L${f(ex)} ${f(py)}" fill="none" stroke="${stc}" ${stw((on?1.6:1)*kk)}/><circle cx="${f(X)}" cy="${f(Y)}" r="${f(1.6*kk)}" fill="${colr}" stroke="${INK}" ${stw(.6*kk)}/>`
          + pill(px, py, w, hgt, on?mix(colr,'#ffffff',.55):'#fff8e6', stc, (on?2:1.1)*kk, colr, hgt/2-1.6*kk, n, fs*.82, c.text, fs, INK) + '</g>';
      }
    }
  }
  if (title){
    const sx = clamp(title.X, vx+70*kk, vx+vw-70*kk), sy = max(vy+30*kk, title.Y), colr = SYSC[title.k], tf = 11.5*kk, w = lblW(title.text, tf)+tf*1.2, h = tf*2.1;
    s += `<g data-title="${title.k}" style="cursor:pointer">` + pill(sx, sy, w, h, mix(colr,'#ffffff',.82), colr, 2*kk, colr, h/2-2.4*kk, title.k, tf*.9, title.text, tf, colr) + '</g>';
  }
  return `<g font-family="${CJKF}" font-weight="800">${s}</g>`;
}

/* ---------- WebGL2 vector renderer + 3D pose cache + retained SVG hit/label layer ---------- */
const _GLS = {
  ready: 0, gl: null, cvs: null, cw: 760, ch: 570,
  pTri: null, pEdge: null, pSh: null, pPlate: null, palTex: null, plateTex: null, shBuf: null, eIdxBuf: null, eIdxCap: 0,
  uTri: null, uEdge: null, uSh: null, uPlate: null,
  triVao: null, triBuf: null, triOff: [0,0,0], triCnt: [0,0,0], triTot: 0,
  edgeTex: null, eCnt0: 0, eCnt1: 0, eCnt2: 0, eTot: 0,
  eVao: null, shVao: null, plateVao: null, plateBuf: null, shArr: new Float32Array(512), plateArr: new Float32Array(30),
  c0: '', c1: '', c2: '', c3: '', c4: null, c5: '', mesh: null,
  svgRoot: null, svgLbl: null, svgHits: null, svgLblEmpty: true, svgTr: null, svgMat: null,
  vb: null, vbW: 0, vbH: 0
};

function _glCompile(gl, vsSrc, fsSrc){
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  return p;
}

function _glEnsureEdgeIdx(gl, nEdges){
  if (nEdges <= _GLS.eIdxCap) return;
  const cap = max(nEdges + 1024, _GLS.eIdxCap * 2, 16384);
  const idx = new Uint32Array(cap * 6);
  for (let i = 0; i < cap; i++){
    const v = i * 4, o = i * 6;
    idx[o]=v; idx[o+1]=v+1; idx[o+2]=v+2; idx[o+3]=v; idx[o+4]=v+2; idx[o+5]=v+3;
  }
  gl.bindVertexArray(_GLS.eVao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, _GLS.eIdxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  _GLS.eIdxCap = cap;
}

function _glInit(){
  if (_GLS.ready) return _GLS.ready > 0;
  const cvs = $('glc'), fig = $('fig');
  if (!cvs || !fig){ _GLS.ready = -1; return false; }
  const gl = cvs.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true });
  if (!gl){ _GLS.ready = -1; return false; }
  _GLS.gl = gl; _GLS.cvs = cvs;

  const vsTri = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in float aMeta;
layout(location=3) in float aFZ;
uniform vec4 uRX, uDX, uView;
uniform vec3 uCamV, uRV0, uRV1, uRV2, uL, uLIN;
uniform vec2 uVB, uZRange;
uniform float uOp;
uniform sampler2D uPal;
out vec4 vCol;
void main(){
  int meta = int(aMeta + 0.5);
  int matId = meta & 255;
  int mode = meta >> 8;
  if (mode != 3 && dot(aNorm, uCamV) <= 5.7735e-7){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec4(0.0); return; }
  vec3 cM = texelFetch(uPal, ivec2(matId, 1), 0).rgb;
  vec3 col = cM;
  if (mode < 2){
    vec3 cL = texelFetch(uPal, ivec2(matId, 0), 0).rgb;
    vec3 cD = texelFetch(uPal, ivec2(matId, 2), 0).rgb;
    vec3 rn = vec3(dot(uRV0, aNorm), dot(uRV1, aNorm), dot(uRV2, aNorm));
    float d = dot(rn, mode == 0 ? uL : uLIN);
    float hi = mode == 0 ? -0.15 : 0.6;
    float lo = mode == 0 ? -0.45 : 0.05;
    float a = smoothstep(hi - 0.18, hi + 0.18, d);
    float b = smoothstep(lo - 0.18, lo + 0.18, d);
    col = a >= 1.0 ? cL : b <= 0.0 ? cD : a > 0.0 ? mix(cM, cL, a) : b < 1.0 ? mix(cD, cM, b) : cM;
  }
  float px = dot(uRX.xyz, aPos) + uRX.w;
  float py = dot(uDX.xyz, aPos) + uDX.w;
  float vx = uView.x + uView.z * px;
  float vy = uView.y + uView.z * py;
  float zSeq = floor(aFZ / 16.0);
  float alpha = aFZ - zSeq * 16.0;
  float ndcZ = -(dot(aPos, uCamV) - uZRange.x) / uZRange.y - zSeq * 0.000004;
  gl_Position = vec4((vx / uVB.x) * 2.0 - 1.0, 1.0 - (vy / uVB.y) * 2.0, ndcZ, 1.0);
  vCol = vec4(col, alpha * uOp);
}`;
  const fsTri = `#version 300 es
precision mediump float;
in vec4 vCol;
out vec4 oCol;
void main(){ oCol = vec4(vCol.rgb * vCol.a, vCol.a); }`;

  // Non-instanced edge shader using gl_VertexID + RGBA32F edge texture (zero instancing overhead!)
  const vsEdge = `#version 300 es
precision highp float;
uniform vec4 uRX, uDX, uView;
uniform vec3 uCamV;
uniform vec2 uVB, uZRange;
uniform float uOp, uInkScale, uPx, uClock;
uniform sampler2D uPal;
uniform sampler2D uEdgeTex;
out vec4 vCol, vPar;
out vec2 vLoc;
out vec3 vDash;
void main(){
  int eid = gl_VertexID >> 2;
  int cid = gl_VertexID & 3;
  int row = eid >> 8;
  int col4 = (eid & 255) << 2;
  vec4 t0 = texelFetch(uEdgeTex, ivec2(col4, row), 0);
  vec4 t1 = texelFetch(uEdgeTex, ivec2(col4 + 1, row), 0);
  vec4 t2 = texelFetch(uEdgeTex, ivec2(col4 + 2, row), 0);
  vec4 aSt = texelFetch(uEdgeTex, ivec2(col4 + 3, row), 0);
  vec3 aA = t0.xyz;
  vec3 aB = vec3(t0.w, t1.xy);
  vec3 aNA = vec3(t1.zw, t2.x);
  vec3 aNB = t2.yzw;
  int kz = int(aSt.w + 0.5);
  int kd = kz & 3;
  float zSeq = float(kz >> 2);
  float w = 0.0, alpha = 1.0, extraBias = 0.0;
  if (kd == 0){
    bool va = dot(aNA, uCamV) > 5.7735e-7;
    bool vb = dot(aNB, uCamV) > 5.7735e-7;
    if (!va && !vb){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    bool sil = va != vb;
    w = sil ? aSt.z : aSt.y;
    if (w <= 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    w *= uInkScale;
    if (sil) extraBias = 0.0001;
  } else if (kd == 1){
    if (dot(aNA, aNA) > 0.01 && dot(aNA, uCamV) <= 5.7735e-7){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    w = aSt.y * uInkScale;
  } else {
    w = aSt.y * uView.z;
    if (kd == 3){ alpha = aSt.z; extraBias = 0.00015; }
    else if (aSt.x > 0.5) extraBias = 0.00008;
  }
  vec2 aQ = vec2((cid == 1 || cid == 2) ? 1.0 : -1.0, (cid >= 2) ? 1.0 : -1.0);
  vec2 pA = vec2(uView.x + uView.z*(dot(uRX.xyz, aA) + uRX.w), uView.y + uView.z*(dot(uDX.xyz, aA) + uDX.w));
  vec2 pB = vec2(uView.x + uView.z*(dot(uRX.xyz, aB) + uRX.w), uView.y + uView.z*(dot(uDX.xyz, aB) + uDX.w));
  vec2 d = pB - pA;
  float sl = length(d);
  vec2 tg = sl > 1e-5 ? d / sl : vec2(1.0, 0.0);
  vec2 pp = vec2(-tg.y, tg.x);
  float hw = w * 0.5, pad = hw + uPx * 1.1;
  vec2 bp = aQ.x < 0.0 ? pA : pB;
  vec2 pos = bp + tg * (aQ.x * pad) + pp * (aQ.y * pad);
  float za = -(dot(aA, uCamV) - uZRange.x) / uZRange.y;
  float zb = -(dot(aB, uCamV) - uZRange.x) / uZRange.y;
  float ndcZ = (aQ.x < 0.0 ? za : zb) - 0.00018 - zSeq * 0.000004 - extraBias;
  gl_Position = vec4((pos.x / uVB.x) * 2.0 - 1.0, 1.0 - (pos.y / uVB.y) * 2.0, ndcZ, 1.0);
  vec3 col = texelFetch(uPal, ivec2(int(aSt.x + 0.5), 1), 0).rgb;
  vCol = vec4(col, alpha * uOp);
  vLoc = vec2(aQ.x < 0.0 ? -pad : sl + pad, aQ.y * pad);
  vPar = vec4(sl, hw, uPx, float(kd));
  vDash = vec3(aNB.x * uView.z, aNB.y * uClock * 16.0 * uView.z, uView.z);
}`;
  const fsEdge = `#version 300 es
precision mediump float;
in vec4 vCol, vPar;
in vec2 vLoc;
in vec3 vDash;
out vec4 oCol;
void main(){
  float dx = max(0.0, max(-vLoc.x, vLoc.x - vPar.x));
  float dist = length(vec2(dx, vLoc.y));
  float aa = 1.0 - smoothstep(max(0.0, vPar.y - vPar.z), vPar.y + vPar.z, dist);
  if (vPar.w > 2.5){
    float per = 4.6 * vDash.z, onL = 2.2 * vDash.z;
    float ph = mod(vLoc.x + vDash.x - vDash.y, per);
    if (ph > onL) discard;
  }
  float a = aa * vCol.a;
  if (a < 0.01) discard;
  oCol = vec4(vCol.rgb * a, a);
}`;

  const vsSh = `#version 300 es
precision highp float;
layout(location=0) in vec2 aP;
uniform vec4 uView;
uniform vec2 uVB;
void main(){
  float vx = uView.x + uView.z * aP.x;
  float vy = uView.y + uView.z * aP.y;
  gl_Position = vec4((vx / uVB.x) * 2.0 - 1.0, 1.0 - (vy / uVB.y) * 2.0, 0.999, 1.0);
}`;
  const fsSh = `#version 300 es
precision mediump float;
uniform vec4 uCol;
out vec4 oCol;
void main(){ oCol = vec4(uCol.rgb * uCol.a, uCol.a); }`;

  const vsPlate = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
uniform vec4 uRX, uDX, uView;
uniform vec3 uCamV;
uniform vec2 uVB, uZRange;
out vec2 vUV;
void main(){
  float vx = uView.x + uView.z * (dot(uRX.xyz, aPos) + uRX.w);
  float vy = uView.y + uView.z * (dot(uDX.xyz, aPos) + uDX.w);
  float ndcZ = -(dot(aPos, uCamV) - uZRange.x) / uZRange.y - 0.0008;
  gl_Position = vec4((vx / uVB.x) * 2.0 - 1.0, 1.0 - (vy / uVB.y) * 2.0, ndcZ, 1.0);
  vUV = aUV;
}`;
  const fsPlate = `#version 300 es
precision mediump float;
in vec2 vUV;
uniform sampler2D uTex;
out vec4 oCol;
void main(){
  vec4 c = texture(uTex, vUV);
  if (c.a < 0.02) discard;
  oCol = vec4(c.rgb * c.a, c.a);
}`;

  _GLS.pTri = _glCompile(gl, vsTri, fsTri);
  _GLS.pEdge = _glCompile(gl, vsEdge, fsEdge);
  _GLS.pSh = _glCompile(gl, vsSh, fsSh);
  _GLS.pPlate = _glCompile(gl, vsPlate, fsPlate);
  const locs = (p, ns) => Object.fromEntries(ns.split(' ').map(k => [k, gl.getUniformLocation(p, k)]));
  _GLS.uTri = locs(_GLS.pTri, 'uRX uDX uView uCamV uRV0 uRV1 uRV2 uL uLIN uVB uZRange uOp uPal');
  _GLS.uEdge = locs(_GLS.pEdge, 'uRX uDX uView uCamV uVB uZRange uOp uInkScale uPx uClock uPal uEdgeTex');
  _GLS.uSh = locs(_GLS.pSh, 'uView uVB uCol');
  _GLS.uPlate = locs(_GLS.pPlate, 'uRX uDX uView uCamV uVB uZRange uTex');

  const mkTex = (unit, lin) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  _GLS.palTex = mkTex(0, false);

  // Render crisp license plate text once into a GPU texture!
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 64;
  const pctx = pc.getContext('2d');
  if (pctx){
    pctx.clearRect(0, 0, 256, 64);
    pctx.fillStyle = INK;
    pctx.font = `800 42px ${CJKF}`;
    pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
    pctx.fillText('粤B·D8246', 128, 35);
  }
  _GLS.plateTex = mkTex(2, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pc);

  const tvao = gl.createVertexArray(), tbuf = gl.createBuffer();
  gl.bindVertexArray(tvao); gl.bindBuffer(gl.ARRAY_BUFFER, tbuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 24);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28);
  _GLS.triVao = tvao; _GLS.triBuf = tbuf;
  _GLS.edgeTex = mkTex(1, false);
  _GLS.eVao = gl.createVertexArray();
  _GLS.eIdxBuf = gl.createBuffer();
  _glEnsureEdgeIdx(gl, 16384);

  const svao = gl.createVertexArray(), sbuf = gl.createBuffer();
  gl.bindVertexArray(svao); gl.bindBuffer(gl.ARRAY_BUFFER, sbuf);
  gl.bufferData(gl.ARRAY_BUFFER, _GLS.shArr.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  _GLS.shVao = svao; _GLS.shBuf = sbuf;

  const pvao = gl.createVertexArray(), pbuf = gl.createBuffer();
  gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  _GLS.plateVao = pvao; _GLS.plateBuf = pbuf;
  gl.bindVertexArray(null);

  // Set static GL state and uniforms once
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);
  gl.polygonOffset(1.0, 1.0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, _GLS.palTex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, _GLS.edgeTex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, _GLS.plateTex);
  const vb = fig.viewBox.baseVal; _GLS.vb = vb; _GLS.vbW = vb.width; _GLS.vbH = vb.height;
  gl.useProgram(_GLS.pTri);
  gl.uniform3f(_GLS.uTri.uL, L[0], L[1], L[2]); gl.uniform3f(_GLS.uTri.uLIN, LIN[0], LIN[1], LIN[2]);
  gl.uniform2f(_GLS.uTri.uVB, vb.width, vb.height); gl.uniform1i(_GLS.uTri.uPal, 0);
  gl.useProgram(_GLS.pEdge);
  gl.uniform2f(_GLS.uEdge.uVB, vb.width, vb.height); gl.uniform1i(_GLS.uEdge.uPal, 0); gl.uniform1i(_GLS.uEdge.uEdgeTex, 1);
  gl.useProgram(_GLS.pSh);
  gl.uniform2f(_GLS.uSh.uVB, vb.width, vb.height);
  gl.useProgram(_GLS.pPlate);
  gl.uniform2f(_GLS.uPlate.uVB, vb.width, vb.height); gl.uniform1i(_GLS.uPlate.uTex, 2);

  const syncSize = () => {
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    const w = max(1, round((fig.clientWidth || 760) * dpr));
    const h = max(1, round((fig.clientHeight || 570) * dpr));
    if (cvs.width !== w || cvs.height !== h){ cvs.width = w; cvs.height = h; _GLS.cw = w; _GLS.ch = h; }
    gl.viewport(0, 0, _GLS.cw, _GLS.ch);
  };
  syncSize();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { syncSize(); if (window.__ui) window.__ui.render(); }).observe(fig);
  _GLS.ready = 1;
  return true;
}

const _LP = new Float64Array(25);
let _lpAct = '', _lpStyle = '', _lpType = '', _lpSwap = false, _lpPullCnt = 0, _lpPull = Object.create(null);
function _poseSame(st){
  if (!_GLS.mesh) return false;
  const p = st.p;
  if (p[1]!==_LP[0]||p[2]!==_LP[1]||p[3]!==_LP[2]||p[4]!==_LP[3]||p[5]!==_LP[4]) return false;
  if (st.hook!==_LP[5]||st.clamp!==_LP[6]||st.lift!==_LP[7]||st.tip!==_LP[8]||st.lidA!==_LP[9]||st.binFull!==_LP[10]||st.pour!==_LP[11]||st.hop!==_LP[12]||st.pk!==_LP[13]||st.slide!==_LP[14]||st.blade!==_LP[15]||st.load!==_LP[16]||st.ej!==_LP[17]||st.dense!==_LP[18]||st.gate!==_LP[19]||st.pile!==_LP[20]) return false;
  const blk = (st.pump || st.busy) && floor(st.clock * 3) % 2 === 0 ? 1 : 0;
  const clk = (st.pour > 0 && st.pour < 1) || (st.act === 'eject' && st.gate > .9 && st.load > .02) ? st.clock : 0;
  if ((st.pump?1:0)!==_LP[21] || blk!==_LP[22] || clk!==_LP[23] || st.binSize!==_LP[24]) return false;
  if (st.act!==_lpAct || st.binStyle!==_lpStyle || st.binType!==_lpType) return false;
  if (st.swapT > 0 || _lpSwap) return false;
  let pc = 0; for (const k in st.pull) if (st.pull[k]){ pc++; if (st.pull[k] !== _lpPull[k]) return false; }
  return pc === _lpPullCnt;
}
function _poseSave(st){
  const p = st.p;
  _LP[0]=p[1]; _LP[1]=p[2]; _LP[2]=p[3]; _LP[3]=p[4]; _LP[4]=p[5];
  _LP[5]=st.hook; _LP[6]=st.clamp; _LP[7]=st.lift; _LP[8]=st.tip; _LP[9]=st.lidA; _LP[10]=st.binFull; _LP[11]=st.pour; _LP[12]=st.hop;
  _LP[13]=st.pk; _LP[14]=st.slide; _LP[15]=st.blade; _LP[16]=st.load; _LP[17]=st.ej; _LP[18]=st.dense; _LP[19]=st.gate; _LP[20]=st.pile;
  _LP[21]=st.pump?1:0;
  _LP[22]=(st.pump || st.busy) && floor(st.clock * 3) % 2 === 0 ? 1 : 0;
  _LP[23]=(st.pour > 0 && st.pour < 1) || (st.act === 'eject' && st.gate > .9 && st.load > .02) ? st.clock : 0;
  _LP[24]=st.binSize;
  _lpAct=st.act; _lpStyle=st.binStyle; _lpType=st.binType; _lpSwap=st.swapT > 0;
  _lpPull = Object.create(null); _lpPullCnt = 0;
  for (const k in st.pull) if (st.pull[k]){ _lpPull[k] = st.pull[k]; _lpPullCnt++; }
}

function _glUploadMesh(mesh){
  const gl = _GLS.gl;
  // Coalesce all 3 triangle buckets into 1 single VBO
  const t0 = mesh.tri[0], t1 = mesh.tri[1], t2 = mesh.tri[2];
  const tLen = t0.len + t1.len + t2.len, tAll = new Float32Array(tLen);
  tAll.set(t0.a.subarray(0, t0.len), 0);
  tAll.set(t1.a.subarray(0, t1.len), t0.len);
  tAll.set(t2.a.subarray(0, t2.len), t0.len + t1.len);
  gl.bindBuffer(gl.ARRAY_BUFFER, _GLS.triBuf);
  gl.bufferData(gl.ARRAY_BUFFER, tAll, gl.STATIC_DRAW);
  _GLS.triCnt[0] = t0.len / 8; _GLS.triCnt[1] = t1.len / 8; _GLS.triCnt[2] = t2.len / 8;
  _GLS.triOff[0] = 0; _GLS.triOff[1] = _GLS.triCnt[0]; _GLS.triOff[2] = _GLS.triCnt[0] + _GLS.triCnt[1];
  _GLS.triTot = tLen / 8;

  // Coalesce all edges + hoses into 1 single RGBA32F edge texture: [edge0, hoseO, hoseC, hoseF, edge1, edge2]
  const eSrc = [mesh.edge[0], mesh.hoseO, mesh.hoseC, mesh.hoseF, mesh.edge[1], mesh.edge[2]];
  let eFloats = 0; for (let i = 0; i < 6; i++) eFloats += eSrc[i].len;
  const nEdges = eFloats >> 4;
  _GLS.eCnt0 = (mesh.edge[0].len + mesh.hoseO.len + mesh.hoseC.len + mesh.hoseF.len) >> 4;
  _GLS.eCnt1 = mesh.edge[1].len >> 4;
  _GLS.eCnt2 = mesh.edge[2].len >> 4;
  _GLS.eTot = nEdges;
  if (nEdges){
    const rows = ceil(nEdges / 256), eAll = new Float32Array(rows * 1024 * 4);
    let eo = 0; for (let i = 0; i < 6; i++){ eAll.set(eSrc[i].a.subarray(0, eSrc[i].len), eo); eo += eSrc[i].len; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, _GLS.edgeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, rows, 0, gl.RGBA, gl.FLOAT, eAll);
    _glEnsureEdgeIdx(gl, nEdges);
  }
  if (mesh.plate){
    const { p, u, v } = mesh.plate, hw = 5.4, hh = 1.6, a = _GLS.plateArr;
    const c = (su, sv) => [p[0]+u[0]*su+v[0]*sv, p[1]+u[1]*su+v[1]*sv, p[2]+u[2]*su+v[2]*sv];
    const p0 = c(-hw, -hh*1.35), p1 = c(hw, -hh*1.35), p2 = c(hw, hh*.45), p3 = c(-hw, hh*.45);
    const vs = [[p0,0,0],[p1,1,0],[p2,1,1],[p0,0,0],[p2,1,1],[p3,0,1]];
    let o = 0; for (const [pt, tu, tv] of vs){ a[o++]=pt[0]; a[o++]=pt[1]; a[o++]=pt[2]; a[o++]=tu; a[o++]=tv; }
    gl.bindBuffer(gl.ARRAY_BUFFER, _GLS.plateBuf);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, _GLS.palTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, mesh.pal);
}

const _SH_RGB = (() => { const c = rgbOf(SHADOW); return [c[0]/255, c[1]/255, c[2]/255]; })();
const _SH_PX = new Float64Array(256), _SH_PY = new Float64Array(256), _SH_I = new Int32Array(256), _SH_LO = new Int32Array(256), _SH_UP = new Int32Array(256);
function _glDrawShadowHull(gl, pts, rx, ry, rz, dx, dy, dz, ox, oy, sxk, syk, alpha){
  const m = pts.length; if (m < 3) return;
  for (let i = 0; i < m; i++){
    const p = pts[i], x = p[0] + p[2]*sxk, y = p[1] + p[2]*syk;
    _SH_PX[i] = rx*x + ry*y + ox; _SH_PY[i] = dx*x + dy*y + oy; _SH_I[i] = i;
  }
  for (let k = 1; k < m; k++){
    const ki = _SH_I[k], kx = _SH_PX[ki], ky = _SH_PY[ki]; let j = k - 1;
    while (j >= 0 && (_SH_PX[_SH_I[j]] > kx || (_SH_PX[_SH_I[j]] === kx && _SH_PY[_SH_I[j]] > ky))){ _SH_I[j+1] = _SH_I[j]; j--; }
    _SH_I[j+1] = ki;
  }
  let nl = 0, nu = 0;
  for (let k = 0; k < m; k++){
    const pi = _SH_I[k], px = _SH_PX[pi], py = _SH_PY[pi];
    while (nl >= 2 && (_SH_PX[_SH_LO[nl-1]]-_SH_PX[_SH_LO[nl-2]])*(py-_SH_PY[_SH_LO[nl-2]]) - (_SH_PY[_SH_LO[nl-1]]-_SH_PY[_SH_LO[nl-2]])*(px-_SH_PX[_SH_LO[nl-2]]) <= 0) nl--;
    _SH_LO[nl++] = pi;
  }
  for (let k = m - 1; k >= 0; k--){
    const pi = _SH_I[k], px = _SH_PX[pi], py = _SH_PY[pi];
    while (nu >= 2 && (_SH_PX[_SH_UP[nu-1]]-_SH_PX[_SH_UP[nu-2]])*(py-_SH_PY[_SH_UP[nu-2]]) - (_SH_PY[_SH_UP[nu-1]]-_SH_PY[_SH_UP[nu-2]])*(px-_SH_PX[_SH_UP[nu-2]]) <= 0) nu--;
    _SH_UP[nu++] = pi;
  }
  const hlen = nl + nu - 2; if (hlen < 3) return;
  const arr = _GLS.shArr; let o = 0;
  const i0 = _SH_LO[0], x0 = _SH_PX[i0], y0 = _SH_PY[i0];
  let prev = _SH_LO[1];
  for (let k = 2; k < hlen; k++){
    const cur = k < nl - 1 ? _SH_LO[k] : _SH_UP[k - (nl - 1)];
    arr[o++]=x0; arr[o++]=y0; arr[o++]=_SH_PX[prev]; arr[o++]=_SH_PY[prev]; arr[o++]=_SH_PX[cur]; arr[o++]=_SH_PY[cur];
    prev = cur;
  }
  gl.uniform4f(_GLS.uSh.uCol, _SH_RGB[0], _SH_RGB[1], _SH_RGB[2], alpha);
  gl.bindBuffer(gl.ARRAY_BUFFER, _GLS.shBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr.subarray(0, o));
  gl.drawArrays(gl.TRIANGLES, 0, o / 2);
}

const _NS = 'http://www.w3.org/2000/svg';
const _HIT_MARK = { other: '#c8cdd2', recycle: '#f4f1ea', hazard: '#f3c21e' };
const _INTERIOR_KEYS = new Set(['2', '3', '4', '8_in', '9', '10', '13', '18']);
function _hitColOf(h, st){
  if (h.matSlot === 1) return GRN.m;
  if (h.matSlot === 2) return GRND.m;
  if (h.matSlot === 3) return CABW.m;
  if (h.matSlot === 4) return ORG.m;
  if (h.isBin) return binMat(st).m;
  return '#43464b';
}
function _syncSvgLayer(mesh, st, tx, ty, zs, rx, ry, rz, dx, dy, dz, ox, oy, items, title, Zp, vb, k){
  const art = $('art');
  if (!_GLS.svgRoot || _GLS.svgRoot.parentNode !== art){
    const fig = $('fig');
    art.innerHTML = '';
    _GLS.svgRoot = document.createElementNS(_NS, 'g');
    _GLS.svgTr = fig.createSVGTransform();
    _GLS.svgMat = fig.createSVGMatrix();
    _GLS.svgRoot.transform.baseVal.appendItem(_GLS.svgTr);
    _GLS.svgLbl = document.createElementNS(_NS, 'g');
    art.appendChild(_GLS.svgRoot);
    art.appendChild(_GLS.svgLbl);
    _GLS.svgHits = null; _GLS.svgLblEmpty = true;
  }
  const root = _GLS.svgRoot, sm = _GLS.svgMat;
  sm.a = zs; sm.b = 0; sm.c = 0; sm.d = zs; sm.e = tx; sm.f = ty;
  _GLS.svgTr.setMatrix(sm);

  // Build hit elements only when mesh changed (SVGPolygonElement + SVGPointList = zero string parsing!)
  if (_GLS.svgHits !== mesh.hitList){
    root.textContent = '';
    const list = mesh.hitList;
    for (let i = 0; i < list.length; i++){
      const h = list[i];
      h.cx = (h.x0+h.x1)*.5; h.cy = (h.y0+h.y1)*.5; h.cz = (h.z0+h.z1)*.5;
      h.interior = _INTERIOR_KEYS.has(h.key);
      const g = document.createElementNS(_NS, 'g');
      g.setAttribute('data-ps', String(h.sys));
      g.setAttribute('data-pn', String(h.n));
      const p = document.createElementNS(_NS, 'polygon');
      p.setAttribute('fill-opacity', '0');
      p.setAttribute('points', '0,0 0,0 0,0 0,0 0,0 0,0');
      g.appendChild(p);
      const pl = p.points;
      h.el = g; h.path = p; h.col = ''; h.hid = false;
      h.p0 = pl.getItem(0); h.p1 = pl.getItem(1); h.p2 = pl.getItem(2);
      h.p3 = pl.getItem(3); h.p4 = pl.getItem(4); h.p5 = pl.getItem(5);
      if (h.isBin){
        const mk = _HIT_MARK[st.binType];
        if (mk){
          const mp = document.createElementNS(_NS, 'path');
          mp.setAttribute('fill', mk); mp.setAttribute('fill-opacity', '0'); mp.setAttribute('d', 'M0 0Z');
          g.appendChild(mp); h.markPath = mp;
        }
      }
      root.appendChild(g);
    }
    _GLS.svgHits = list;
  }

  const hideInt = k <= 0.001 && st.E[1] < .01 && st.E[2] < .01 && st.E[4] < .01 && st.gate < .05;
  // Order ~30 hit groups by their 3D center depth (move ONLY swapped visible nodes in DOM!)
  const list = mesh.hitList, vx = CAM_V[0], vy = CAM_V[1], vz = CAM_V[2];
  for (let i = 0; i < list.length; i++){
    const h = list[i];
    if (hideInt && h.interior){
      if (!h.hid){ h.hid = true; h.el.style.display = 'none'; }
      h.dp = -1e9;
    } else {
      if (h.hid){ h.hid = false; h.el.style.display = ''; }
      h.dp = h.cx*vx + h.cy*vy + h.cz*vz;
    }
  }
  for (let i = 1; i < list.length; i++){
    const h = list[i], hd = h.dp; let j = i - 1;
    if (list[j].dp > hd){
      while (j >= 0 && list[j].dp > hd){ list[j+1] = list[j]; j--; }
      list[j+1] = h;
      root.insertBefore(h.el, list[j+2].el);
    }
  }

  const F = (vx >= 0 ? 1 : 0) | (vy >= 0 ? 2 : 0) | (vz >= 0 ? 4 : 0);
  const c0 = F ^ 1, c1 = c0 ^ 2, c2 = c1 ^ 1, c3 = c2 ^ 4, c4 = c3 ^ 2, c5 = c4 ^ 1;
  for (let i = 0; i < list.length; i++){
    const h = list[i];
    if (h.hid) continue;
    const x0 = h.x0, y0 = h.y0, z0 = h.z0, x1 = h.x1, y1 = h.y1, z1 = h.z1;
    let px, py, pz;
    px=(c0&1)?x1:x0; py=(c0&2)?y1:y0; pz=(c0&4)?z1:z0; h.p0.x=rx*px+ry*py+rz*pz+ox; h.p0.y=dx*px+dy*py+dz*pz+oy;
    px=(c1&1)?x1:x0; py=(c1&2)?y1:y0; pz=(c1&4)?z1:z0; h.p1.x=rx*px+ry*py+rz*pz+ox; h.p1.y=dx*px+dy*py+dz*pz+oy;
    px=(c2&1)?x1:x0; py=(c2&2)?y1:y0; pz=(c2&4)?z1:z0; h.p2.x=rx*px+ry*py+rz*pz+ox; h.p2.y=dx*px+dy*py+dz*pz+oy;
    px=(c3&1)?x1:x0; py=(c3&2)?y1:y0; pz=(c3&4)?z1:z0; h.p3.x=rx*px+ry*py+rz*pz+ox; h.p3.y=dx*px+dy*py+dz*pz+oy;
    px=(c4&1)?x1:x0; py=(c4&2)?y1:y0; pz=(c4&4)?z1:z0; h.p4.x=rx*px+ry*py+rz*pz+ox; h.p4.y=dx*px+dy*py+dz*pz+oy;
    px=(c5&1)?x1:x0; py=(c5&2)?y1:y0; pz=(c5&4)?z1:z0; h.p5.x=rx*px+ry*py+rz*pz+ox; h.p5.y=dx*px+dy*py+dz*pz+oy;
    const col = _hitColOf(h, st);
    if (h.col !== col){ h.col = col; h.path.setAttribute('fill', col); }
  }

  // Update labels only when visible
  if (items.length || title){
    _GLS.svgLbl.innerHTML = labelLayer(items, title, Zp, INK0, vb);
    _GLS.svgLblEmpty = false;
  } else if (!_GLS.svgLblEmpty){
    _GLS.svgLbl.textContent = '';
    _GLS.svgLblEmpty = true;
  }
}

const _GL_GRD = [], _GL_LFT = new Float64Array(6), _NO_ITEMS = [];
let INK0 = 0, PARTS_SB = [0,0,0,0];
function scene(st){
  if (!INK0) INK0 = INK_K;
  GST = st; const stE = st.E; for (let i = 0; i < 6; i++) stE[i] = ease(clamp01(st.p[i]));
  if (!_glInit()) return _sceneSvgFallback(st);
  const vb = _GLS.vb, vx = vb.x, vy = vb.y, vw = _GLS.vbW, vh = _GLS.vbH;
  let mesh = _GLS.mesh;
  if (!_poseSame(st)){
    setFrames(st);
    PARTS = []; INK_K = INK0 / (st.zs || 1);
    glRecBegin(st);
    buildChassis(st); buildCab(st); buildBody(st); buildLifter(st); buildHydraulic(st); buildOther(st); buildPile(st);
    mesh = glRecEnd();
    mesh.parts = PARTS; mesh.parts._noHl = true;
    mesh.box = bboxOf(PARTS.flatMap(p => p.box));
    _glUploadMesh(mesh);
    _GLS.mesh = mesh; _poseSave(st);
    _GLS.c0 = GRN.m; _GLS.c1 = CABW.m; _GLS.c2 = ORG.m; _GLS.c3 = RFL; _GLS.c4 = st.binColor; _GLS.c5 = st.binType;
  } else {
    PARTS = mesh.parts;
    if (GRN.m !== _GLS.c0 || CABW.m !== _GLS.c1 || ORG.m !== _GLS.c2 || RFL !== _GLS.c3 || st.binColor !== _GLS.c4 || st.binType !== _GLS.c5){
      _GLS.c0 = GRN.m; _GLS.c1 = CABW.m; _GLS.c2 = ORG.m; _GLS.c3 = RFL; _GLS.c4 = st.binColor; _GLS.c5 = st.binType;
      _glSyncDynPal(mesh.pal, st);
      const gl = _GLS.gl;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, _GLS.palTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, mesh.pal);
    }
  }
  const bx = mesh.box;
  const cxw = (bx[0][0]+bx[1][0])*.5, cyw = (bx[0][1]+bx[1][1])*.5, czw = (bx[0][2]+bx[1][2])*.5;
  const Rr = hypot(bx[1][0]-bx[0][0], bx[1][1]-bx[0][1])*.5, Hh = bx[1][2]-min(0,bx[0][2]);
  const pr = rad(PITCH), noLbl = document.documentElement.classList.contains('nolabels'), showL = st.sel>0 || st.busy || st.auto || !noLbl;
  const zt = clamp(min((showL?.64:.9)*vw/(2*Rr*CAM_K*.97), .84*vh/(CAM_K*(cos(pr)*Hh+2*Rr*sin(pr)*.85))), .5, 2.2);
  st.zs = st.zs ? st.zs+(zt-st.zs)*.2 : zt; st.zoomMoving = abs(st.zs-zt) > .002; if (!st.zoomMoving) st.zs = zt;
  const zs = st.zs;
  const rx = CAM_K*CAM_R[0], ry = CAM_K*CAM_R[1], rz = CAM_K*CAM_R[2];
  const dx = CAM_K*CAM_D[0], dy = CAM_K*CAM_D[1], dz = CAM_K*CAM_D[2];
  const ox = (RC[0]-RC[1])*C + OX - (rx*RC[0] + ry*RC[1] + rz*RCZ);
  const oy = (RC[0]+RC[1])*S - RCZ + OY - (dx*RC[0] + dy*RC[1] + dz*RCZ);
  const fpx = rx*cxw + ry*cyw + rz*(Hh*.5) + ox, fpy = dx*cxw + dy*cyw + dz*(Hh*.5) + oy;
  const tx = vx+vw*.5-zs*fpx, ty = vy+vh*.53-zs*fpy, k = ease(st.xr||0);

  // Run painter's order (O(N) fast depth sort!)
  orderParts(PARTS);
  const sba = PARTS._m ? PARTS._m.sbAll : [0,0,0,0];
  PARTS_SB[0] = tx+zs*sba[0]; PARTS_SB[1] = ty+zs*sba[1]; PARTS_SB[2] = tx+zs*sba[2]; PARTS_SB[3] = ty+zs*sba[3];
  INK_K = INK0;

  // Render with WebGL2 (4 draw calls in opaque mode!)
  const gl = _GLS.gl;
  const dMid = cxw*CAM_V[0] + cyw*CAM_V[1] + czw*CAM_V[2];
  const dHalf = hypot(bx[1][0]-bx[0][0], bx[1][1]-bx[0][1], bx[1][2]-bx[0][2])*.6 + 40;

  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // Pass 1: Cast ground shadows
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.useProgram(_GLS.pSh);
  gl.uniform4f(_GLS.uSh.uView, tx, ty, zs, 0);
  gl.bindVertexArray(_GLS.shVao);
  const ta = rad(YAW - YAW0), tc = cos(ta), ts = sin(ta), sk = .45/.85;
  const sxk = (SH[0]*tc - SH[1]*ts)*sk, syk = (SH[0]*ts + SH[1]*tc)*sk;
  if (stE[1] <= .15 && stE[2] <= .15 && stE[3] <= .15 && stE[4] <= .15 && stE[5] <= .15){
    if (mesh.shAll.length) _glDrawShadowHull(gl, mesh.shAll, rx, ry, rz, dx, dy, dz, ox, oy, sxk, syk, .9);
  } else {
    _GL_LFT[0]=0; _GL_LFT[1]=stE[1]; _GL_LFT[2]=stE[2]; _GL_LFT[3]=max(stE[2],stE[3]); _GL_LFT[4]=stE[4]; _GL_LFT[5]=stE[5];
    _GL_GRD.length = 0;
    for (let g = 0; g < 6; g++){
      const pts = mesh.shGroups[g]; if (!pts.length) continue;
      if (_GL_LFT[g] > .15) _glDrawShadowHull(gl, pts, rx, ry, rz, dx, dy, dz, ox, oy, sxk, syk, .13);
      else for (let i = 0; i < pts.length; i++) _GL_GRD.push(pts[i]);
    }
    if (_GL_GRD.length) _glDrawShadowHull(gl, _GL_GRD, rx, ry, rz, dx, dy, dz, ox, oy, sxk, syk, .9);
  }

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.POLYGON_OFFSET_FILL);

  const uT = _GLS.uTri, uE = _GLS.uEdge;
  gl.useProgram(_GLS.pTri);
  gl.uniform4f(uT.uRX, rx, ry, rz, ox); gl.uniform4f(uT.uDX, dx, dy, dz, oy);
  gl.uniform4f(uT.uView, tx, ty, zs, 0); gl.uniform2f(uT.uZRange, dMid, dHalf);
  gl.uniform3f(uT.uCamV, CAM_V[0], CAM_V[1], CAM_V[2]);
  gl.uniform3f(uT.uRV0, RV00, RV01, RV02); gl.uniform3f(uT.uRV1, RV10, RV11, RV12); gl.uniform3f(uT.uRV2, RV20, RV21, RV22);

  if (k <= 0.001){
    gl.depthMask(true); gl.uniform1f(uT.uOp, 1.0);
    if (_GLS.triTot){ gl.bindVertexArray(_GLS.triVao); gl.drawArrays(gl.TRIANGLES, 0, _GLS.triTot); }
    gl.depthMask(false); gl.useProgram(_GLS.pEdge);
    gl.uniform4f(uE.uRX, rx, ry, rz, ox); gl.uniform4f(uE.uDX, dx, dy, dz, oy);
    gl.uniform4f(uE.uView, tx, ty, zs, 0); gl.uniform2f(uE.uZRange, dMid, dHalf);
    gl.uniform3f(uE.uCamV, CAM_V[0], CAM_V[1], CAM_V[2]);
    gl.uniform1f(uE.uOp, 1.0); gl.uniform1f(uE.uInkScale, INK0 * zs);
    gl.uniform1f(uE.uPx, vw / _GLS.cw); gl.uniform1f(uE.uClock, st.clock);
    if (_GLS.eTot){ gl.bindVertexArray(_GLS.eVao); gl.drawElements(gl.TRIANGLES, _GLS.eTot * 6, gl.UNSIGNED_INT, 0); }
  } else {
    gl.depthMask(true); gl.uniform1f(uT.uOp, 1.0);
    gl.bindVertexArray(_GLS.triVao);
    if (_GLS.triCnt[0]) gl.drawArrays(gl.TRIANGLES, 0, _GLS.triCnt[0]);
    gl.depthMask(false); gl.useProgram(_GLS.pEdge);
    gl.uniform4f(uE.uRX, rx, ry, rz, ox); gl.uniform4f(uE.uDX, dx, dy, dz, oy);
    gl.uniform4f(uE.uView, tx, ty, zs, 0); gl.uniform2f(uE.uZRange, dMid, dHalf);
    gl.uniform3f(uE.uCamV, CAM_V[0], CAM_V[1], CAM_V[2]);
    gl.uniform1f(uE.uOp, 1.0); gl.uniform1f(uE.uInkScale, INK0 * zs);
    gl.uniform1f(uE.uPx, vw / _GLS.cw); gl.uniform1f(uE.uClock, st.clock);
    gl.bindVertexArray(_GLS.eVao);
    if (_GLS.eCnt0) gl.drawElements(gl.TRIANGLES, _GLS.eCnt0 * 6, gl.UNSIGNED_INT, 0);
    const opW = 1 - .45*k, opS = 1 - .8*k;
    gl.useProgram(_GLS.pTri); gl.depthMask(true); gl.uniform1f(uT.uOp, opW);
    if (_GLS.triCnt[1]){ gl.bindVertexArray(_GLS.triVao); gl.drawArrays(gl.TRIANGLES, _GLS.triOff[1], _GLS.triCnt[1]); }
    gl.useProgram(_GLS.pEdge); gl.depthMask(false); gl.uniform1f(uE.uOp, opW);
    if (_GLS.eCnt1){ gl.bindVertexArray(_GLS.eVao); gl.drawElements(gl.TRIANGLES, _GLS.eCnt1 * 6, gl.UNSIGNED_INT, _GLS.eCnt0 * 24); }
    gl.useProgram(_GLS.pTri); gl.uniform1f(uT.uOp, opS);
    if (_GLS.triCnt[2]){ gl.bindVertexArray(_GLS.triVao); gl.drawArrays(gl.TRIANGLES, _GLS.triOff[2], _GLS.triCnt[2]); }
    gl.useProgram(_GLS.pEdge); gl.uniform1f(uE.uOp, opS);
    if (_GLS.eCnt2){ gl.bindVertexArray(_GLS.eVao); gl.drawElements(gl.TRIANGLES, _GLS.eCnt2 * 6, gl.UNSIGNED_INT, (_GLS.eCnt0 + _GLS.eCnt1) * 24); }
  }
  if (mesh.plate && vis(mesh.plate.n)){
    gl.depthMask(false); gl.useProgram(_GLS.pPlate);
    const uP = _GLS.uPlate;
    gl.uniform4f(uP.uRX, rx, ry, rz, ox); gl.uniform4f(uP.uDX, dx, dy, dz, oy);
    gl.uniform4f(uP.uView, tx, ty, zs, 0); gl.uniform2f(uP.uZRange, dMid, dHalf);
    gl.uniform3f(uP.uCamV, CAM_V[0], CAM_V[1], CAM_V[2]);
    gl.bindVertexArray(_GLS.plateVao); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // Build labels only if needed
  let items = _NO_ITEMS, title = null, Zp = null;
  if (showL){
    items = [];
    setFrames(st);
    Zp = p => [tx+zs*p[0], ty+zs*p[1]];
    const act = activeParts(st), add = (n, on, always) => items.push({ n, text:PNAME[n], w:lblPoint(n), on, always });
    if (st.sel > 0){
      for (let n = 1; n <= 25; n++) if (SYS_OF(n) === st.sel) add(n, st.subSel===n||act.has(n), true);
      const ws = items.map(it => Zp(P(...it.w))); title = { k:st.sel, text:SYSN[st.sel], X:ws.reduce((a,q)=>a+q[0],0)/ws.length, Y:min(...ws.map(q=>q[1]))-34*INK0 };
    } else if (st.busy || st.auto) for (const n of [14,15,16,24,9,10,12,18,20,21]) add(n, act.has(n), true);
    else if (!noLbl) for (let n = 1; n <= 25; n++) add(n, false);
  }
  _syncSvgLayer(mesh, st, tx, ty, zs, rx, ry, rz, dx, dy, dz, ox, oy, items, title, Zp, vb, k);
  return null;
}

function _sceneSvgFallback(st){
  // Fallback pure-SVG path (if WebGL2 unavailable)
  setFrames(st);
  PARTS = []; INK_K = INK0/(st.zs||1);
  buildChassis(st); buildCab(st); buildBody(st); buildLifter(st); buildHydraulic(st); buildOther(st); buildPile(st);
  const vb = $('fig').viewBox.baseVal, { x:vx, y:vy, width:vw, height:vh } = vb, bx = bboxOf(PARTS.flatMap(p=>p.box));
  const [cxw, cyw] = [0,1].map(i => (bx[0][i]+bx[1][i])/2), Rr = hypot(bx[1][0]-bx[0][0], bx[1][1]-bx[0][1])/2, Hh = bx[1][2]-min(0,bx[0][2]);
  const pr = rad(PITCH), noLbl = document.documentElement.classList.contains('nolabels'), showL = st.sel>0 || st.busy || st.auto || !noLbl;
  const zt = clamp(min((showL?.64:.9)*vw/(2*Rr*CAM_K*.97), .84*vh/(CAM_K*(cos(pr)*Hh+2*Rr*sin(pr)*.85))), .5, 2.2);
  st.zs = st.zs ? st.zs+(zt-st.zs)*.2 : zt; st.zoomMoving = abs(st.zs-zt) > .002; if (!st.zoomMoving) st.zs = zt;
  const zs = st.zs, Fp = P(cxw,cyw,Hh/2), tx = vx+vw*.5-zs*Fp[0], ty = vy+vh*.53-zs*Fp[1], Zp = p => [tx+zs*p[0], ty+zs*p[1]], k = ease(st.xr||0);
  const body = orderParts(PARTS).map(p => { const g = p.hose ? p.svg : `<g data-ps="${p.sys}" data-pn="${p.n}">${p.svg}</g>`; return k>0&&(p.shell||p.wheel) ? `<g opacity="${f(1-(p.shell?.8:.45)*k)}">${g}</g>` : g; }).join('');
  let shN = '', shF = ''; const E = st.E, groups = seqN(6, () => []), ground = [], lifted = [0, E[1], E[2], max(E[2],E[3]), E[4], E[5]], sb = [1e9,1e9,-1e9,-1e9];
  for (const p of PARTS){ groups[p.sys===1&&p.n>1?0:p.sys].push(...p.pts); for (let i = 0; i < 4; i++) sb[i] = i<2 ? min(sb[i],p.sb[i]) : max(sb[i],p.sb[i]); }
  groups.forEach((pts, i) => { if (!pts.length) return; if (lifted[i]>.15) shF += castShadow(pts,0); else ground.push(...pts); });
  if (ground.length) shN = castShadow(ground, 0);
  PARTS_SB = sb.map((v, i) => (i%2?ty:tx)+zs*v); INK_K = INK0;
  const out = `<g transform="translate(${f(tx)} ${f(ty)}) scale(${zs.toFixed(4)})"><g opacity=".9">${shN}</g><g opacity=".13">${shF}</g>${body}</g>`;
  const act = activeParts(st), items = [], add = (n, on, always) => items.push({ n, text:PNAME[n], w:lblPoint(n), on, always }); let title = null;
  if (st.sel > 0){
    for (let n = 1; n <= 25; n++) if (SYS_OF(n) === st.sel) add(n, st.subSel===n||act.has(n), true);
    const ws = items.map(it => Zp(P(...it.w))); title = { k:st.sel, text:SYSN[st.sel], X:ws.reduce((a,q)=>a+q[0],0)/ws.length, Y:min(...ws.map(q=>q[1]))-34*INK0 };
  } else if (st.busy || st.auto) for (const n of [14,15,16,24,9,10,12,18,20,21]) add(n, act.has(n), true);
  else if (!noLbl) for (let n = 1; n <= 25; n++) add(n, false);
  return items.length || title ? out + labelLayer(items, title, Zp, INK0, vb) : out;
}
function buildPile(st){
  if (st.pile <= .01) return;
  useWorld(8); const n = round(34*min(1, st.pile)), R0 = 14;
  for (let i = 0; i < n; i++){
    const a = rnd(i+300)*2*PI, rr = R0*sqrt(rnd(i+340)), h = 1.2+1.4*rnd(i+380);
    garB(24+rr*cos(a)*.8, YC+rr*sin(a)*1.3, max(0, (1-rr/R0)*7*min(1,st.pile)), h*.6, h*.7, h, i);
  }
  if (st.act === 'eject' && st.gate > .9 && st.load > .02) for (let i = 0; i < 7; i++){
    const t = (st.clock*1.6+i/7)%1, M = FT.body([41,YC+(rnd(i+9)-.5)*30,26]), h = .9+.7*rnd(i);
    garB(lerp(M[0],30,t), M[1], lerp(M[2],4,t*t)-h, h, h, 2*h, i+3);
  }
}
