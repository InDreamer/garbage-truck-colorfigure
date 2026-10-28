
/* ================= painter's order =================
   Two parts that overlap on screen are ordered by, in turn: boxes separated along an axis; one part lying wholly
   outside a face plane of the other (convex parts); a part inside a shell before the shell; then depth. */
function polysOverlap(A, B){
  for (const poly of [A, B]){
    for (let i = 0; i < poly.length; i++){
      const p = poly[i], q = poly[(i+1) % poly.length], nx = q[1] - p[1], ny = p[0] - q[0], ln = Math.hypot(nx, ny) || 1;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const v of A){ const d = (v[0]*nx + v[1]*ny)/ln; if (d < a0) a0 = d; if (d > a1) a1 = d; }
      for (const v of B){ const d = (v[0]*nx + v[1]*ny)/ln; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      if (a1 <= b0 + .05 || b1 <= a0 + .05) return false;
    }
  }
  return true;
}
// q wholly outside one of p's face planes: q goes after p if the viewer is on that outer side
function planeOrder(p, q){
  if (!p.planes) return 0;
  let best = null, bm = -1e9;
  for (const [n, d] of p.planes){ let mn = 1e9; for (const v of q.pts){ const t = dot(n, v) - d; if (t < mn) mn = t; } if (mn > bm){ bm = mn; best = n; } }
  if (bm < -.08) return 0;
  return dot(best, CAM_V) > 0 ? -1 : 1;
}
function orderParts(ps){
  const n = ps.length;
  for (const p of ps){
    p.hl = hull(p.pts.map(q => P(q[0], q[1], q[2])));
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const q of p.hl){ if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; }
    p.sb = [a, b, c, d]; p.dp = depthOf(boxMid(p.box));
  }
  const adj = Array.from({ length: n }, () => []), ind = new Array(n).fill(0);
  const idx = [...ps.keys()].sort((i, j) => ps[i].sb[0] - ps[j].sb[0]);
  for (let ii = 0; ii < n; ii++){ const i = idx[ii], p = ps[i];
    for (let jj = ii + 1; jj < n; jj++){ const j = idx[jj], q = ps[j];
      if (q.sb[0] >= p.sb[2]) break;
      if (p.sb[3] <= q.sb[1] || q.sb[3] <= p.sb[1]) continue;
      if (!polysOverlap(p.hl, q.hl)) continue;
      let r = sepOrder(p, q);
      if (!r) r = planeOrder(p, q);
      if (!r) r = -planeOrder(q, p);
      if (!r && p.rank !== q.rank) r = p.rank < q.rank ? -1 : 1;
      if (!r) r = p.dp < q.dp ? -1 : 1;
      if (r < 0){ adj[i].push(j); ind[j]++; } else { adj[j].push(i); ind[i]++; } } }
  const ready = [], done = new Array(n).fill(false), out = [];
  for (let i = 0; i < n; i++) if (!ind[i]) ready.push(i);
  while (out.length < n){
    if (!ready.length){ let best = -1; for (let i = 0; i < n; i++) if (!done[i] && (best < 0 || ind[i] < ind[best] || (ind[i] === ind[best] && ps[i].dp < ps[best].dp))) best = i; ready.push(best); }
    let bi = 0; for (let k = 1; k < ready.length; k++) if (ps[ready[k]].dp < ps[ready[bi]].dp) bi = k;
    const u = ready.splice(bi, 1)[0]; if (done[u]) continue; done[u] = true; out.push(u);
    for (const v of adj[u]) if (!done[v] && --ind[v] === 0) ready.push(v);
  }
  return out.map(i => ps[i]);
}

/* ================= labels: anchors per part number (local point in a frame, moved like the part) ================= */
const LBL = {
  1: ['cab', [158, 48, 52]], 2: ['ch', [148, 31, 28]], 3: ['ch', [130, 30, 24]], 4: ['ch', [112, 25, 17.6]], 5: ['ch', [AX_R[1], 29, 13]],
  6: ['ch', [60, 33.6, 19]], 7: ['ch', [AX_F, 48.2, 15], { pull: [0, 12, 0] }], 8: ['body', [100, 48, 58]], 9: ['gate', 'slide'], 10: ['body', 'ej'],
  11: ['body', [72, 48, 40], { pull: [0, 14, 0] }], 12: ['gate', [20, 49, 58]], 13: ['body', [40.3, 48.4, 46]], 14: ['carr', [2.6, 36.6, 17]],
  15: ['arm', [4.8, 36, 14]], 16: ['lift', [6, 39.4, 19]], 17: ['lift', [7, 38.6, 26]], 18: ['ch', [121, 29.8, 19.6]], 19: ['ch', [112, 45, 17]],
  20: ['gate', [28, 51.6, 31.5]], 21: ['ch', [80, 29.8, 15.6]], 22: ['body', [128, 51, 34], { xo: [0, 12, 4] }], 23: ['gate', [17, 50.6, 37], { xo: [-10, 10, 0] }],
  24: ['gate', [8.3, 25, 41.5], { xo: [-14, 0, 0] }], 25: ['gate', [26.6, 45, 68], { xo: [0, 0, 10] }] };
function lblPoint(n){
  const [fr, p, o] = LBL[n];
  use(fr, n, o || {});
  let lp = p;
  if (p === 'slide'){ const { Q } = packerGeo(GST); lp = [Q[0] + 9*slideU[0], YC, Q[1] + 9*slideU[1]]; }
  if (p === 'ej') lp = [GST.ej, 46.8, 54];
  return wpt(lp);
}
// which part numbers are working right now (their labels light up)
function activeParts(st){
  const a = new Set(), A = st.act;
  if (st.pump){ a.add(18); a.add(20); a.add(21); }
  if (A === 'lift'){ a.add(14); a.add(16); }
  if (A === 'tip'){ a.add(15); a.add(16); }
  if (A === 'blade' || A === 'slide') a.add(9);
  if (A === 'eject') a.add(10);
  if (A === 'gate') a.add(12);
  if (st.pour > 0 && st.pour < 1) a.add(24);
  if (st.hook > 0 && st.hook < 1 || st.clamp > 0 && st.clamp < 1) a.add(14);
  return a;
}
const lblW = (t, fs) => [...t].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 1.05 : .62), 0)*fs + fs*3;
function labelLayer(st, items, title, Zp, kk){
  const svgEl = document.getElementById('fig'), vb = svgEl.viewBox.baseVal, btn = document.getElementById('btns');
  const u = window.LBL_U ? LBL_U() : 0, fs = u ? 10*u : 8.6*kk, hgt = u ? 17*u : fs*1.85, gap = hgt + (u ? 3*u : 2.6*kk);
  const pts = items.map(it => Zp(P(...it.w)));
  let s = '';
  if (items.length){
    const xs = PARTS_SB, cx = (xs[0] + xs[2])/2;
    const L = [], R = [];
    items.forEach((it, i) => { const c = { ...it, X: pts[i][0], Y: pts[i][1], w: u ? hgt*(it.n > 9 ? 1.3 : 1) : lblW(it.text, fs) }; (c.X < cx ? L : R).push(c); });
    // keep the two columns about even
    while (L.length > R.length + 3){ L.sort((a, b) => b.X - a.X); R.push(L.shift()); }
    while (R.length > L.length + 3){ R.sort((a, b) => a.X - b.X); L.push(R.shift()); }
    const top = { [-1]: vb.y + fs*1.2, [1]: vb.y + fs*1.2 };
    if (btn && svgEl.getScreenCTM()){ const r = btn.getBoundingClientRect(), q = new DOMPoint(r.right, r.bottom + 14).matrixTransform(svgEl.getScreenCTM().inverse()); if (q.y > top[-1]) top[-1] = q.y + hgt/2; }
    const sp2 = document.getElementById('stats'), vs = document.querySelector('.vset');
    if (sp2 && svgEl.getScreenCTM()){ const r = (vs || sp2).getBoundingClientRect(), q = new DOMPoint(r.left, r.bottom + 10).matrixTransform(svgEl.getScreenCTM().inverse()); if (q.y > top[1]) top[1] = q.y + hgt/2; }
    const bot = vb.y + vb.height - hgt;
    for (const [col, sd] of [[L, -1], [R, 1]]){
      col.sort((a, b) => a.Y - b.Y);
      let y = -1e9; for (const c of col){ c.py = Math.max(c.Y, y + gap, top[sd]); y = c.py; }
      const over = col.length ? col[col.length - 1].py - bot : 0;
      if (over > 0){ let lim = bot; for (let i = col.length - 1; i >= 0; i--){ col[i].py = Math.min(col[i].py, lim); lim = col[i].py - gap; } }
      const maxW = Math.max(0, ...col.map(c => c.w));
      for (const c of col){
        const edge = sd < 0 ? Math.max(vb.x + 4*kk, xs[0] - 14*kk - maxW) : Math.min(vb.x + vb.width - 4*kk - maxW, xs[2] + 14*kk);
        const px = sd < 0 ? edge + maxW - c.w/2 : edge + c.w/2, ex = px - sd*c.w/2;
        const lit = c.on, colr = SYSC[SYS_OF(c.n)];
        s += `<g class="${c.always ? 'tg2' : 'tag'}${lit ? ' on' : ''}" data-n="${c.n}" data-t="${c.text}"><path d="M${f(c.X)} ${f(c.Y)}L${f(ex - sd*5*kk)} ${f(c.py)}L${f(ex)} ${f(c.py)}" fill="none" stroke="${lit ? colr : INK}" style="stroke-width:${f((lit ? 1.6 : 1)*kk)}px"/>`
          + `<circle cx="${f(c.X)}" cy="${f(c.Y)}" r="${f(1.6*kk)}" fill="${colr}" stroke="${INK}" style="stroke-width:${f(.6*kk)}px"/>`
          + `<rect x="${f(px - c.w/2)}" y="${f(c.py - hgt/2)}" width="${f(c.w)}" height="${f(hgt)}" rx="${f(hgt/2)}" fill="${lit ? mix(colr, '#ffffff', .55) : '#fff8e6'}" stroke="${lit ? colr : INK}" style="stroke-width:${f((lit ? 2 : 1.1)*kk)}px"/>`
          + (u ? `<text x="${f(px)}" y="${f(c.py + fs*.36)}" font-size="${f(fs)}" text-anchor="middle" font-family="${CJKF}" font-weight="800" fill="${INK}">${c.n}</text>`
            : `<circle cx="${f(px - c.w/2 + hgt/2)}" cy="${f(c.py)}" r="${f(hgt/2 - 1.6*kk)}" fill="${colr}"/>`
            + `<text x="${f(px - c.w/2 + hgt/2)}" y="${f(c.py + fs*.32)}" font-size="${f(fs*.82)}" text-anchor="middle" font-family="${CJKF}" font-weight="800" fill="#fff">${c.n}</text>`
            + `<text x="${f(px - c.w/2 + hgt + fs*.35)}" y="${f(c.py + fs*.36)}" font-size="${f(fs)}" font-family="${CJKF}" font-weight="800" fill="${INK}">${c.text}</text>`) + `</g>`;
      }
    }
  }
  if (title){ const sx = Math.min(vb.x + vb.width - 70*kk, Math.max(vb.x + 70*kk, title.X)), sy = Math.max(vb.y + 30*kk, title.Y), colr = SYSC[title.k], tf = 11.5*kk;
    const w = lblW(title.text, tf) + tf*1.2, h = tf*2.1;
    s += `<g data-title="${title.k}" style="cursor:pointer"><rect x="${f(sx - w/2)}" y="${f(sy - h/2)}" width="${f(w)}" height="${f(h)}" rx="${f(h/2)}" fill="${mix(colr, '#ffffff', .82)}" stroke="${colr}" style="stroke-width:${f(2*kk)}px"/>`
      + `<circle cx="${f(sx - w/2 + h/2)}" cy="${f(sy)}" r="${f(h/2 - 2.4*kk)}" fill="${colr}"/><text x="${f(sx - w/2 + h/2)}" y="${f(sy + tf*.36)}" font-size="${f(tf*.9)}" text-anchor="middle" font-family="${CJKF}" font-weight="800" fill="#fff">${title.k}</text>`
      + `<text x="${f(sx - w/2 + h + tf*.4)}" y="${f(sy + tf*.37)}" font-size="${f(tf)}" font-family="${CJKF}" font-weight="800" fill="${colr}">${title.text}</text></g>`; }
  return s;
}

/* ================= the scene ================= */
let INK0 = 0, PARTS_SB = [0, 0, 0, 0];
function scene(st, m){
  if (!INK0) INK0 = INK_K;
  GST = st;
  st.E = st.p.map(v => ease(clamp01(v)));
  setFrames(st);
  PARTS = [];
  INK_K = INK0/(st.zs || 1);
  buildChassis(st); buildCab(st); buildBody(st); buildLifter(st); buildHydraulic(st); buildOther(st); buildPile(st);
  // framing: fit what is on show (turning does not change the zoom), smoothly
  const svgEl = document.getElementById('fig'), vb = svgEl.viewBox.baseVal;
  const bx = bboxOf(PARTS.flatMap(p => [p.box[0], p.box[1]])), cxw = (bx[0][0] + bx[1][0])/2, cyw = (bx[0][1] + bx[1][1])/2;
  const Rr = Math.hypot((bx[1][0] - bx[0][0])/2, (bx[1][1] - bx[0][1])/2), Hh = bx[1][2] - Math.min(0, bx[0][2]);
  const pc = Math.cos(PITCH*Math.PI/180), ps = Math.sin(PITCH*Math.PI/180);
  const Wp = 2*Rr*CAM_K*.97, Hp = CAM_K*(pc*Hh + 2*Rr*ps*.85);
  const showL = st.sel > 0 || st.busy || !document.documentElement.classList.contains('nolabels');
  const zt = Math.max(.5, Math.min(2.2, Math.min((showL ? .64 : .9)*vb.width/Wp, .84*vb.height/Hp)));
  st.zs = st.zs ? st.zs + (zt - st.zs)*.2 : zt;
  if (Math.abs(st.zs - zt) > .002) st.zoomMoving = true; else { st.zs = zt; st.zoomMoving = false; }
  const zs = st.zs; INK_K = INK0/zs;
  const Fp = P(cxw, cyw, Hh/2), Ap = [vb.x + vb.width*.5, vb.y + vb.height*.53];
  const tx = Ap[0] - zs*Fp[0], ty = Ap[1] - zs*Fp[1], Zp = p => [tx + zs*p[0], ty + zs*p[1]];
  // the parts in painter's order; shells fade in see-through
  const k = ease(st.xr || 0), ord = orderParts(PARTS);
  let body = '';
  for (const p of ord){
    let g = p.hose ? p.svg : `<g data-ps="${p.sys}" data-pn="${p.n}">${p.svg}</g>`;
    if (k > 0 && p.shell) g = `<g opacity="${f(1 - .8*k)}">${g}</g>`;
    else if (k > 0 && p.wheel) g = `<g opacity="${f(1 - .45*k)}">${g}</g>`;
    body += g;
  }
  // shadows: what stands on the ground casts full, lifted systems a faint one
  let shN = '', shF = '';
  const groups = {};
  for (const p of PARTS){ const key = p.sys === 1 && p.n === 1 ? 'cab' : p.sys === 4 ? 'h' : p.sys === 5 ? 'o' : p.sys === 3 ? 'l' : p.sys === 2 ? 'b' : 'c'; (groups[key] = groups[key] || []).push(...p.pts); }
  const lifted = { cab: st.E[1], b: st.E[2], l: Math.max(st.E[2], st.E[3]), h: st.E[4], o: st.E[5], c: 0 };
  const ground = [];
  for (const [kk, pts] of Object.entries(groups)){ if (lifted[kk] > .15) shF += castShadow(pts, 0); else ground.push(...pts); }
  if (ground.length) shN = castShadow(ground, 0);
  INK_K = INK0;
  PARTS_SB = (() => { const b = PARTS.map(p => p.sb); return [Math.min(...b.map(q => q[0])), Math.min(...b.map(q => q[1])), Math.max(...b.map(q => q[2])), Math.max(...b.map(q => q[3]))].map((v, i) => i % 2 ? ty + zs*v : tx + zs*v); })();
  INK_K = INK0/zs;
  let out = `<g transform="translate(${f(tx)} ${f(ty)}) scale(${zs.toFixed(4)})"><g opacity=".9">${shN}</g><g opacity=".13">${shF}</g>${body}</g>`;
  // labels: a separated system shows its own; while working the busy parts; the Labels switch shows all 25
  INK_K = INK0;
  const act = activeParts(st), items = [];
  let title = null;
  if (st.sel > 0){
    for (let n = 1; n <= 25; n++) if (SYS_OF(n) === st.sel) items.push({ n, text: PNAME[n], w: lblPoint(n), on: st.subSel === n || act.has(n), always: true });
    const ws = items.map(it => Zp(P(...it.w)));
    title = { k: st.sel, text: SYSN[st.sel], X: ws.reduce((a, q) => a + q[0], 0)/ws.length, Y: Math.min(...ws.map(q => q[1])) - 34*INK0 };
  } else if (st.busy || st.auto){
    for (const n of [14, 15, 16, 24, 9, 10, 12, 18, 20, 21]) items.push({ n, text: PNAME[n], w: lblPoint(n), on: act.has(n), always: true });
  } else {
    for (let n = 1; n <= 25; n++) items.push({ n, text: PNAME[n], w: lblPoint(n), on: false });
  }
  out += labelLayer(st, items, title, Zp, INK0);
  return out;
}
// refuse pushed out on the ground behind the open tailgate (a mound), and the stream falling into it
function buildPile(st){
  if (st.pile <= .01) return;
  useWorld(8);
  const n = Math.round(34*Math.min(1, st.pile)), R0 = 14;
  for (let i = 0; i < n; i++){ const a = rnd(i + 300)*2*Math.PI, rr = R0*Math.sqrt(rnd(i + 340)), h = 1.2 + 1.4*rnd(i + 380);
    const x = 24 + rr*Math.cos(a)*.8, y = YC + rr*Math.sin(a)*1.3, z = Math.max(0, (1 - rr/R0)*7*Math.min(1, st.pile));
    gB(x - h*.6, y - h*.7, z, x + h*.6, y + h*.7, z + h, matOf(GAR[i % GAR.length]), .3, { ink: .5 }); }
  if (st.act === 'eject' && st.gate > .9 && st.load > .02){
    for (let i = 0; i < 7; i++){ const t = (st.clock*1.6 + i/7) % 1, M = FT.body([41, YC + (rnd(i + 9) - .5)*30, 26]);
      const p = [lerp(M[0], 30, t), M[1], lerp(M[2], 4, t*t)], h = .9 + .7*rnd(i);
      gB(p[0] - h, p[1] - h, p[2] - h, p[0] + h, p[1] + h, p[2] + h, matOf(GAR[(i + 3) % GAR.length]), .3, { ink: .5 }); }
  }
}
