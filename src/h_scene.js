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
function orderParts(ps){
  const n = ps.length, s0 = P(0,0,0); ORDER_STATS.pairs = ORDER_STATS.tiebreak = ORDER_STATS.dropped = 0;
  for (let i = 0; i < n; i++){
    const p = ps[i]; p.i = i; p.hl = hull(p.pts.map(q => P(...q)));
    const [xs, ys] = [0,1].map(k => p.hl.map(q=>q[k]));
    p.sb = [min(...xs), min(...ys), max(...xs), max(...ys)]; p.dp = depthOf(boxMid(p.box)); p.axes = projectionAxes(p.hl); p.rt = null;
  }
  const EA = [], EB = [], EW = [], idx = [...ps.keys()].sort((i,j) => ps[i].sb[0]-ps[j].sb[0]);
  for (let ii = 0; ii < n; ii++){ const i = idx[ii], p = ps[i];
    for (let jj = ii+1; jj < n; jj++){ const j = idx[jj], q = ps[j];
      if (q.sb[0] >= p.sb[2]) break;
      if (p.sb[3]<=q.sb[1] || q.sb[3]<=p.sb[1] || (p.seg!==undefined && p.seg===q.seg && abs(i-j)===1) || !polysOverlap(p.hl,q.hl,p.axes,q.axes)) continue;
      const r = pairOrder(p, q, s0); ORDER_STATS.pairs++; EA.push(r<0?i:j); EB.push(r<0?j:i); EW.push(PAIR_W);
    }
  }
  const ne = EW.length, key = Float64Array.from(EW, (w,e) => floor(min(w*64,1e9))*1048576+e).sort(), i32 = (m, v) => { const a = new Int32Array(m); return v ? a.fill(v) : a; };
  const seq = [...ps.keys()].sort((i,j) => ps[i].dp-ps[j].dp || i-j), ord = i32(n), hF = i32(n,-1), hB = i32(n,-1), nF = i32(ne), nB = i32(ne), seen = new Uint8Array(n);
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

let INK0 = 0, PARTS_SB = [0,0,0,0];
function scene(st){
  if (!INK0) INK0 = INK_K;
  GST = st; st.E = st.p.map(v => ease(clamp01(v))); setFrames(st); PARTS = []; INK_K = INK0/(st.zs||1);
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
