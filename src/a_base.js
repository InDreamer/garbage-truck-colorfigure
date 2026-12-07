/* 后装压缩式垃圾车: palettes, dimensions, frames, 3D solid builders */
const CJKF = "ui-monospace,Menlo,'PingFang SC','Microsoft YaHei','Noto Sans CJK SC','WenQuanYi Zen Hei',monospace";
const [CABW,GRN,GRND,ORG,BLU,CHS,TYRE,RIM,RED,ENG,ALU,RUB] = mList('fbfaf5,e4e4dd,bfc2bc 80c556,5fa43c,376a22 5fa43c,4a8a2e,2a5218 f7a83e,df842b,9c5414 6d8cf0,4766cf,28388a 62666c,43464b,25272b 4c4c4f,323235,1b1b1d f1f2f0,c9ccca,8e9391 f0614f,cf4131,88251a 5c6066,46494e,2d2f33 e9ecec,c3c9cb,8b9497 3d3d40,2a2a2c,161617');
const AMB = '#f6b73c', GLASS = '#bfe0ea'; let RFL = '#e8463a';
const SYSC = ' #3b7be0 #45a33a #ef8a1c #5a50d4 #e0463a'.split(' '), SYSN = ' 驾驶室与底盘 垃圾箱 上料机构 液压系统 其他部件'.split(' ');
const PNAME = ' 驾驶室 发动机 变速箱 传动轴 前后桥 车架 车轮/轮胎 箱体 压缩装置 推板 侧板 后门 密封条 挂桶提升装置 翻斗装置 液压油缸 连接架 液压泵 液压油箱 控制阀组 油管 电控系统 操作面板 进料口 安全装置'.split(' ');
const SYS_OF = n => n <= 7 ? 1 : n <= 13 ? 2 : n <= 17 ? 3 : n <= 21 ? 4 : 5;
const YC = 25, RAIL_Y = [16.4, 33.6], RZ0 = 16, RZ1 = 21.5, WR = 10.5, AX_F = 150, AX_R = [62, 89], BX0 = 40, BX1 = 134, BZ0 = 23, BZ1 = 63, HINGE = [40, 64.5], PIV = [5.5, 28], EJ0 = 48, EJ1 = 112, GU0 = [23, 28], GU1 = [30, 46];
const GATE_PROF = [[40,64.5],[22,65],[13,55],[9,42],[9,26],[10.5,19],[15,14.5],[26,13],[36,15],[40,19]];
const CAB_PROF = [[141,27],[171,27],[172.5,30],[172.5,41],[171.8,44],[168.3,56],[165.8,60],[143,60],[141,58]];

const vadd = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], vsc = (a, k) => [a[0]*k, a[1]*k, a[2]*k], lerp = (a, b, t) => a + (b-a)*t;
const clamp01 = t => clamp(t, 0, 1), sstep = t => smooth(0, 1, t);
const rotXZ = (p, c, a) => { const s = sin(a), co = cos(a), dx = p[0]-c[0], dz = p[2]-c[1]; return [c[0]+dx*co-dz*s, p[1], c[1]+dx*s+dz*co]; };
const rotN = (n, a) => { const s = sin(a), co = cos(a); return [n[0]*co-n[2]*s, n[1], n[0]*s+n[2]*co]; };
const ord2 = (a, b) => a < b ? [a, b] : [b, a];
const jObj = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const jSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const FT = {}, FN = {}, FT0 = {};
function makeFrames(st, e, T, N){
  const id = p => p, ga = rad(-st.gate*68), ta = rad(-st.tip*135), lh = st.lift*7, cabO = vsc([30,0,46], e[1]), bodyO = vsc([0,0,56], e[2]), liftO = vsc([-38,0,6], e[3]);
  T.ch = N.ch = N.cab = N.body = N.olb = id; T.cab = p => vadd(p, cabO); T.body = p => vadd(p, bodyO);
  T.gate = p => T.body(rotXZ(p, HINGE, ga)); T.lift = p => vadd(T.gate(p), liftO);
  T.arm = p => T.lift(rotXZ(p, PIV, ta)); T.carr = p => T.arm([p[0], p[1], p[2] + lh]);
  N.gate = N.lift = n => rotN(n, ga); N.arm = N.carr = n => N.gate(rotN(n, ta));
  const bx = -8*(1 - st.hook), dz = binSpec(st).dz, sw = st.swapT > 0 ? st.swapT : 0, ou = 1 - sw, bl = vadd(bodyO, liftO);
  T.bin = p => st.hook >= 1 ? T.carr([p[0], p[1], p[2] + dz]) : vadd([p[0]+bx-20*sw*sw*(1-st.hook), p[1], p[2]+dz*st.hook], bl);
  N.bin = n => st.hook >= 1 ? N.carr(n) : n; T.olb = p => vadd([p[0]-8, p[1]+46*ou*ou, p[2]], bl);
}
const setFrames = st => { makeFrames(st, st.E, FT, FN); makeFrames(st, [0,0,0,0,0,0], FT0, {}); };

let PARTS = [], CX = null, GST = null;
let GL_REC = false, _GL_CUR = null, _GL_DECO_N = null, _GL_BUCKET = 0, _GL_DECO_SEQ = 0, _GL_BIN_MAT = null;
const _GL_SH_DIRS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) _GL_SH_DIRS.push([x, y, z]);

function _glNewBuf(cap){ return { a: new Float32Array(cap), len: 0 }; }
function _glEnsure(b, add){
  if (b.len + add <= b.a.length) return b.a;
  const na = new Float32Array(max(b.a.length * 2, b.len + add + 1024));
  na.set(b.a); b.a = na; return na;
}
function _glMatSlot(m){
  if (m === GRN) return 1;
  if (m === GRND) return 2;
  if (m === CABW) return 3;
  if (m === ORG) return 4;
  if (_GL_BIN_MAT && m === _GL_BIN_MAT) return 5;
  const k = m.l + m.m + m.d, cur = _GL_CUR;
  let id = cur.matMap.get(k);
  if (id === undefined){
    id = cur.matCnt++;
    cur.matMap.set(k, id);
    const l = rgbOf(m.l), md = rgbOf(m.m), d = rgbOf(m.d), p = cur.pal;
    p[id*4]=l[0]; p[id*4+1]=l[1]; p[id*4+2]=l[2]; p[id*4+3]=255;
    p[(256+id)*4]=md[0]; p[(256+id)*4+1]=md[1]; p[(256+id)*4+2]=md[2]; p[(256+id)*4+3]=255;
    p[(512+id)*4]=d[0]; p[(512+id)*4+1]=d[1]; p[(512+id)*4+2]=d[2]; p[(512+id)*4+3]=255;
  }
  return id;
}
function _glColSlot(col){
  if (col === INK) return 0;
  if (col === RFL && (CX.n === 8 || CX.n === 11 || CX.n === 12 || CX.n === 25)) return 6;
  if (col === GRN.d && (CX.n === 8 || CX.n === 10 || CX.n === 12)) return 7;
  if (col === CABW.m && CX.n === 1) return 8;
  if (col === ORG.d && CX.n === 14 && CX.fr !== 'bin') return 9;
  if (_GL_BIN_MAT && CX.fr === 'bin'){
    if (col === _GL_BIN_MAT.m) return 10;
    if (col === _GL_BIN_MAT.d) return 11;
  }
  const cur = _GL_CUR;
  let id = cur.matMap.get(col);
  if (id === undefined){
    id = cur.matCnt++;
    cur.matMap.set(col, id);
    const c = rgbOf(col), p = cur.pal;
    p[id*4]=c[0]; p[id*4+1]=c[1]; p[id*4+2]=c[2]; p[id*4+3]=255;
    p[(256+id)*4]=c[0]; p[(256+id)*4+1]=c[1]; p[(256+id)*4+2]=c[2]; p[(256+id)*4+3]=255;
    p[(512+id)*4]=c[0]; p[(512+id)*4+1]=c[1]; p[(512+id)*4+2]=c[2]; p[(512+id)*4+3]=255;
  }
  return id;
}
function _glSyncDynPal(pal, st){
  const setM = (id, m) => {
    const l = rgbOf(m.l), md = rgbOf(m.m), d = rgbOf(m.d);
    pal[id*4]=l[0]; pal[id*4+1]=l[1]; pal[id*4+2]=l[2]; pal[id*4+3]=255;
    pal[(256+id)*4]=md[0]; pal[(256+id)*4+1]=md[1]; pal[(256+id)*4+2]=md[2]; pal[(256+id)*4+3]=255;
    pal[(512+id)*4]=d[0]; pal[(512+id)*4+1]=d[1]; pal[(512+id)*4+2]=d[2]; pal[(512+id)*4+3]=255;
  };
  const setC = (id, col) => {
    const c = rgbOf(col);
    pal[id*4]=c[0]; pal[id*4+1]=c[1]; pal[id*4+2]=c[2]; pal[id*4+3]=255;
    pal[(256+id)*4]=c[0]; pal[(256+id)*4+1]=c[1]; pal[(256+id)*4+2]=c[2]; pal[(256+id)*4+3]=255;
    pal[(512+id)*4]=c[0]; pal[(512+id)*4+1]=c[1]; pal[(512+id)*4+2]=c[2]; pal[(512+id)*4+3]=255;
  };
  const bm = binMat(st);
  setC(0, INK); setM(1, GRN); setM(2, GRND); setM(3, CABW); setM(4, ORG); setM(5, bm);
  setC(6, RFL); setC(7, GRN.d); setC(8, CABW.m); setC(9, ORG.d); setC(10, bm.m); setC(11, bm.d);
}
function glRecBegin(st){
  GL_REC = true; _GL_DECO_N = null; _GL_BUCKET = 0; _GL_DECO_SEQ = 0; _GL_BIN_MAT = null;
  const pal = new Uint8Array(256 * 3 * 4);
  _glSyncDynPal(pal, st);
  _GL_CUR = {
    tri: [_glNewBuf(65536), _glNewBuf(16384), _glNewBuf(16384)],
    edge: [_glNewBuf(65536), _glNewBuf(16384), _glNewBuf(16384)],
    hoseO: _glNewBuf(2048), hoseC: _glNewBuf(2048), hoseF: _glNewBuf(2048),
    pal, matMap: new Map(), matCnt: 12,
    plate: null, hits: new Map(),
    shBest: Array.from({ length: 6 }, () => new Float64Array(26).fill(-1e18)),
    shPts: Array.from({ length: 6 }, () => new Array(26)),
    shAny: new Uint8Array(6),
    parts: null, box: null, dirty: true
  };
}
function glRecEnd(){
  GL_REC = false; _GL_DECO_N = null; _GL_BIN_MAT = null;
  const cur = _GL_CUR; _GL_CUR = null;
  // Deduplicate shadow envelope points per group
  cur.shGroups = cur.shPts.map((arr, g) => {
    if (!cur.shAny[g]) return [];
    const out = [], seen = new Set();
    for (let i = 0; i < 26; i++){
      const p = arr[i]; if (!p) continue;
      const k = p[0].toFixed(2)+','+p[1].toFixed(2)+','+p[2].toFixed(2);
      if (!seen.has(k)){ seen.add(k); out.push(p); }
    }
    return out;
  });
  // Pre-merged <=26 extreme points across all groups for fast assembled shadow hull
  const shAll = [], seenAll = new Set();
  for (let d = 0; d < 26; d++){
    let best = -1e18, bp = null;
    for (let g = 0; g < 6; g++) if (cur.shAny[g] && cur.shBest[g][d] > best){ best = cur.shBest[g][d]; bp = cur.shPts[g][d]; }
    if (bp){
      const k = bp[0].toFixed(2)+','+bp[1].toFixed(2)+','+bp[2].toFixed(2);
      if (!seenAll.has(k)){ seenAll.add(k); shAll.push(bp); }
    }
  }
  cur.shAll = shAll;
  cur.hitList = [...cur.hits.values()];
  return cur;
}
function _glPushTri(buf, p0, p1, p2, nx, ny, nz, meta, fz){
  const a = _glEnsure(buf, 24); let o = buf.len;
  a[o++]=p0[0]; a[o++]=p0[1]; a[o++]=p0[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
  a[o++]=p1[0]; a[o++]=p1[1]; a[o++]=p1[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
  a[o++]=p2[0]; a[o++]=p2[1]; a[o++]=p2[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
  buf.len = o;
}
function _glPushPoly(buf, pts, nx, ny, nz, meta, fz){
  const m = pts.length; if (m < 3) return;
  const a = _glEnsure(buf, (m - 2) * 24), p0 = pts[0]; let o = buf.len;
  for (let i = 1; i < m - 1; i++){
    const p1 = pts[i], p2 = pts[i + 1];
    a[o++]=p0[0]; a[o++]=p0[1]; a[o++]=p0[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
    a[o++]=p1[0]; a[o++]=p1[1]; a[o++]=p1[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
    a[o++]=p2[0]; a[o++]=p2[1]; a[o++]=p2[2]; a[o++]=nx; a[o++]=ny; a[o++]=nz; a[o++]=meta; a[o++]=fz;
  }
  buf.len = o;
}
function _glPushEdge(buf, p0, p1, nAx, nAy, nAz, nBx, nBy, nBz, colSlot, wFace, wHull, kindZ){
  const a = _glEnsure(buf, 16); let o = buf.len;
  a[o++]=p0[0]; a[o++]=p0[1]; a[o++]=p0[2]; a[o++]=p1[0]; a[o++]=p1[1]; a[o++]=p1[2];
  a[o++]=nAx; a[o++]=nAy; a[o++]=nAz; a[o++]=nBx; a[o++]=nBy; a[o++]=nBz;
  a[o++]=colSlot; a[o++]=wFace; a[o++]=wHull; a[o++]=kindZ;
  buf.len = o;
}
function _glTrackShadowAndHit(part, idx, matSlot){
  const cur = _GL_CUR, g = part.sys === 1 && part.n > 1 ? 0 : part.sys;
  const sb = cur.shBest[g], sp = cur.shPts[g], pts = part.pts;
  cur.shAny[g] = 1;
  for (let i = 0; i < pts.length; i++){
    const p = pts[i], x = p[0], y = p[1], z = p[2];
    for (let d = 0; d < 26; d++){
      const dr = _GL_SH_DIRS[d], v = x*dr[0] + y*dr[1] + z*dr[2];
      if (v > sb[d]){ sb[d] = v; sp[d] = p; }
    }
  }
  if (part.hose) return;
  const b = part.box;
  let hk;
  if (part.n === 11) hk = '11_' + (b[0][1] > YC ? 'R' : 'L');
  else if (part.n === 7) hk = '7_' + (b[0][1] > YC ? 'R' : 'L');
  else if (part.n === 8){
    if (!part.shell) hk = '8_in';
    else if (b[0][2] >= BZ1 - 2) hk = '8_top';
    else if (b[1][2] <= BZ0 + 3) hk = '8_bot';
    else if (b[0][0] >= BX1 - 2) hk = '8_fr';
    else hk = '8_re';
  } else if (part.n === 25) hk = '25_' + CX.fr + '_' + (b[0][1] > YC ? 'R' : 'L');
  else if (CX.fr === 'bin') hk = 'bin';
  else if (CX.fr === 'olb') hk = 'olb';
  else hk = String(part.n);
  let h = cur.hits.get(hk);
  if (!h){
    h = { key: hk, sys: part.sys, n: part.n, x0: b[0][0], y0: b[0][1], z0: b[0][2], x1: b[1][0], y1: b[1][1], z1: b[1][2], ids: [idx], matSlot, fr: CX.fr, isBin: CX.fr === 'bin' };
    cur.hits.set(hk, h);
  } else {
    if (b[0][0]<h.x0) h.x0=b[0][0]; if (b[0][1]<h.y0) h.y0=b[0][1]; if (b[0][2]<h.z0) h.z0=b[0][2];
    if (b[1][0]>h.x1) h.x1=b[1][0]; if (b[1][1]>h.y1) h.y1=b[1][1]; if (b[1][2]>h.z1) h.z1=b[1][2];
    h.ids.push(idx);
    if (matSlot >= 1 && matSlot <= 5) h.matSlot = matSlot;
  }
}
function _glHullW(box, w){
  const dx = box[1][0]-box[0][0], dy = box[1][1]-box[0][1], dz = box[1][2]-box[0][2];
  const s = dx + dy + dz;
  const ref = (INK0 || INK_K || 1) * INK_REF_VB;
  return min(w, .9 + 14 * (dx*dy + dy*dz + dz*dx) / ((s + 1e-6) * ref));
}
function _glRecSolid(A, B, m, w, sh, inkW, o, pl, pts, isRod){
  const n = A.length, cen = avg(pts), sideN = new Array(n);
  for (let i = 0; i < n; i++){
    const a0 = A[i], a1 = A[(i+1)%n], b0 = B[i];
    let nr = norm(cross(sub(a1, a0), sub(b0, a0)));
    if (!isFinite(nr[0])) nr = [0, 0, 1];
    else if (dot(nr, sub(a0, cen)) < 0) nr = [-nr[0], -nr[1], -nr[2]];
    sideN[i] = nr;
    pl.push([nr, dot(nr, a0)]);
  }
  let nA, nB;
  if (isRod){
    nB = o._d; nA = [-nB[0], -nB[1], -nB[2]];
    pl.push([nB, dot(nB, B[0])], [nA, dot(nA, A[0])]);
  } else {
    const cn = polyN(A);
    nA = dot(cn, sub(avg(A), avg(B))) > 0 ? cn : [-cn[0], -cn[1], -cn[2]];
    nB = [-nA[0], -nA[1], -nA[2]];
    pl.push([nA, dot(nA, A[0])], [nB, dot(nB, B[0])]);
  }
  const bucket = (o.shell ?? CX.shell) ? 2 : CX.wheel ? 1 : 0;
  const ms = _glMatSlot(m), shMode = sh === toneI ? 1 : 0, meta = ms + shMode * 256;
  const tb = _GL_CUR.tri[bucket], eb = _GL_CUR.edge[bucket];
  const box = bboxOf(pts), hw = _glHullW(box, inkW), wf = isRod ? 0 : w, wc = isRod ? w * .8 : w;
  for (let i = 0; i < n; i++){
    const i1 = (i + 1) % n, sn = sideN[i], snPrev = sideN[(i + n - 1) % n];
    _glPushTri(tb, A[i], A[i1], B[i1], sn[0], sn[1], sn[2], meta, 1);
    _glPushTri(tb, A[i], B[i1], B[i], sn[0], sn[1], sn[2], meta, 1);
    _glPushEdge(eb, A[i], A[i1], nA[0], nA[1], nA[2], sn[0], sn[1], sn[2], 0, wc, hw, 0);
    _glPushEdge(eb, B[i], B[i1], nB[0], nB[1], nB[2], sn[0], sn[1], sn[2], 0, wc, hw, 0);
    _glPushEdge(eb, A[i], B[i], snPrev[0], snPrev[1], snPrev[2], sn[0], sn[1], sn[2], 0, wf, hw, 0);
  }
  if (!isRod || o._hasCap){
    _glPushPoly(tb, A, nA[0], nA[1], nA[2], meta, 1);
    _glPushPoly(tb, B, nB[0], nB[1], nB[2], meta, 1);
  }
  const partIdx = PARTS.length;
  const part = { svg: '', pts, planes: pl, box, sys: CX.sys, n: CX.n, shell: o.shell ?? CX.shell, wheel: CX.wheel, rank: o.rank ?? ((o.shell ?? CX.shell) ? 1 : 0) };
  PARTS.push(part);
  _glTrackShadowAndHit(part, partIdx, ms);
  if (o.deco){ _GL_BUCKET = bucket; _GL_DECO_SEQ = 0; o.deco(); }
  return part;
}

const PULL = { 1:[16,0,10], 2:[0,40,4], 3:[0,36,2], 4:[0,30,0], 6:[0,-34,0], 8:[0,0,12], 9:[0,46,6], 10:[0,62,0], 12:[-18,0,0], 13:[-12,0,0], 14:[-12,0,0], 15:[-8,0,10], 17:[0,0,-6], 18:[0,16,0], 19:[0,14,0], 20:[0,14,0], 21:[0,0,-6], 22:[0,10,0], 23:[-6,10,0], 24:[-14,0,0] };
const blendFr = (fr, p, sys) => { const k4 = GST.E[4]; if (sys !== 4 || !k4) return FT[fr](p); const a = FT0[fr](p), b = FT[fr](p); return V3.map(i => lerp(a[i], b[i], 1 - k4)); };
function use(fr, n, o = {}){
  const st = GST, sys = SYS_OF(n), pv = o.pull || PULL[n], pk = st.pull[n] || 0;
  let off = vsc(sys === 4 ? [0,40,-4] : sys === 5 && o.xo ? o.xo : [0,0,0], st.E[sys]);
  if (pk && pv) off = vadd(off, vsc(pv, pk));
  CX = { fr, n, sys, off, shell: !!o.shell, wheel: !!o.wheel, T: p => vadd(blendFr(fr, p, sys), off), N: FN[fr] };
}
const wpt = p => CX.T(p), wAt = (fr, p) => vadd(blendFr(fr, p, CX.sys), CX.off), fvis = n => vis(CX.N(n)), side = y => y > YC ? 1 : -1;
const bboxOf = pts => { const a = [1e9,1e9,1e9], b = [-1e9,-1e9,-1e9]; for (const p of pts) for (let i = 0; i < 3; i++){ if (p[i] < a[i]) a[i] = p[i]; if (p[i] > b[i]) b[i] = p[i]; } return [a, b]; };
const polyN = p => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < p.length; i++){ const a = p[i], b = p[(i+1)%p.length]; nx += (a[1]-b[1])*(a[2]+b[2]); ny += (a[2]-b[2])*(a[0]+b[0]); nz += (a[0]-b[0])*(a[1]+b[1]); } return norm([nx, ny, nz]); };
function solid(A, B, m, w = .8, sh = tone, pl){
  const s = quads(A, B, m && ((q, nr) => shape(q, sh(nr, m), w)), pl);
  const cn = polyN(A), nA = dot(cn, sub(avg(A), avg(B))) > 0 ? cn : cn.map(v => -v), nB = nA.map(v => -v);
  if (pl) pl.push([nA, dot(nA, A[0])], [nB, dot(nB, B[0])]);
  return m ? s + (vis(nA) ? shape(A, sh(nA, m), w) : '') + (vis(nB) ? shape(B, sh(nB, m), w) : '') : pl;
}
const planesOf = (A, B) => solid(A, B, null, 0, tone, []);
function push(svg, wp, o = {}){
  const part = { svg, pts: wp, planes: o.planes, box: bboxOf(wp), sys: CX.sys, n: CX.n, shell: o.shell ?? CX.shell, wheel: CX.wheel, rank: o.rank ?? ((o.shell ?? CX.shell) ? 1 : 0) };
  PARTS.push(part); return part;
}
const pushSolid = (A, B, m, w, o, inkDef) => {
  const pl = [], pts = [...A, ...B];
  if (GL_REC) return _glRecSolid(A, B, m, w, o.sh || tone, o.ink ?? inkDef, o, pl, pts, false);
  return push(solid(A, B, m, w, o.sh || tone, pl) + (o.deco ? o.deco() : '') + hullInk(pts, o.ink ?? inkDef), pts, { ...o, planes: pl });
};
function gB(x0, y0, z0, x1, y1, z1, m, w = .8, o = {}){
  if (typeof o === 'number') o = { ink: o };
  const r = z => [[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(wpt);
  return pushSolid(r(z0), r(z1), m, w, o, 1.4);
}
function gPr(prof, axis, c0, c1, m, o = {}){ const mk = c => prof.map(([u, v]) => wpt(axis === 'y' ? [u,c,v] : axis === 'x' ? [c,u,v] : [u,v,c])); return pushSolid(mk(c0), mk(c1), m, o.w ?? .8, o, 2); }
function gR(a, b, r, m, w = .7, o = {}){
  const A = o.world ? a : wpt(a), Bp = o.world ? b : wpt(b); if (hypot(...sub(Bp, A)) < 1e-9) return null;
  const r1 = o.r1 ?? r, sides = o.sides || 14, [d, u, v] = rodFrame(A, Bp);
  if (GL_REC){
    const ring = (p, rr) => seqN(sides, i => { const t = i/sides*2*PI, c = cos(t)*rr, s2 = sin(t)*rr; return [p[0]+u[0]*c+v[0]*s2, p[1]+u[1]*c+v[1]*s2, p[2]+u[2]*c+v[2]*s2]; });
    const rA = ring(A, r), rB = ring(Bp, r1), pts = [...rA, ...rB], pl = [];
    const part = _glRecSolid(rA, rB, m, w, o.sh || toneI, w, { ...o, _d: d, _hasCap: max(r, r1) > 0 }, pl, pts, true);
    part._cyl = [A[0],A[1],A[2], Bp[0],Bp[1],Bp[2], u[0],u[1],u[2], v[0],v[1],v[2], r, r1];
    return part;
  }
  const [svg, pts, planes] = rodSolid(A, Bp, r, r1, sides, m, o.sh || toneI, w);
  const part = push(svg + (o.deco ? o.deco() : ''), pts, { ...o, planes });
  part._cyl = [A[0],A[1],A[2], Bp[0],Bp[1],Bp[2], u[0],u[1],u[2], v[0],v[1],v[2], r, r1];
  return part;
}
function gCyl(a, b, rb, bl, m, o = {}){
  if (!o.world){ a = wpt(a); b = wpt(b); }
  const L = hypot(...sub(b, a)); if (L < 1e-9) return [];
  const d = sub(b, a).map(v => v/L), bl2 = max(0, min(bl, L - .6)), ow = { ...o, world: true };
  return [gR(a, vadd(a, vsc(d, bl2)), rb, m, .8, ow), gR(vadd(a, vsc(d, max(0, bl2 - .4))), b, rb*.45, ALU, .6, ow)].filter(Boolean);
}
function gHose(pts, flow, dir = 1, wd = .55){
  const W = pts.map(p => p.fr ? wAt(p.fr, p.p) : wpt(p)), hoseId = PARTS.length; let acc = 0;
  for (let i = 0; i < W.length - 1; i++){
    const a = W[i], b = W[i + 1], ln = hypot(...sub(b, a)); if (ln < 1e-6) continue;
    const [, u, v] = rodFrame(a, b), hw = wd + .22, ring = e => [[1,1],[-1,1],[-1,-1],[1,-1]].map(([cu, cv]) => V3.map(k => e[k]+hw*(cu*u[k]+cv*v[k])));
    const A = ring(a), B = ring(b), ps = [...A, ...B];
    if (GL_REC){
      const cur = _GL_CUR, partIdx = PARTS.length;
      _glPushEdge(cur.hoseO, a, b, 0,0,0, 0,0,0, 0, wd*2 + .45, 0, 2);
      _glPushEdge(cur.hoseC, a, b, 0,0,0, 0,0,0, _glColSlot('#2f3a5c'), wd*2, 0, 2);
      if (flow > 0) _glPushEdge(cur.hoseF, a, b, 0,0,0, acc, dir, flow, _glColSlot('#86c8ff'), wd*1.1, flow, 3);
      acc += ln;
      const part = { svg: '', pts: ps, planes: planesOf(A, B), box: bboxOf(ps), sys: 4, n: 21, shell: false, rank: 0, hose: true, seg: hoseId };
      PARTS.push(part);
      _glTrackShadowAndHit(part, partIdx, 0);
      continue;
    }
    const d2 = pd([a, b], false), hp = (col, sw, ex = '') => `<path d="${d2}" fill="none" stroke="${col}" style="stroke-width:${f(sw)}" stroke-linecap="round"${ex}/>`;
    const s = hp(INK, wd*2 + .45) + hp('#2f3a5c', wd*2) + (flow > 0 ? hp('#86c8ff', wd*1.1, ` stroke-dasharray="2.2 2.4" stroke-dashoffset="${f(acc - dir*GST.clock*16)}" opacity="${f(flow)}"`) : '');
    acc += ln;
    PARTS.push({ svg: s, pts: ps, planes: planesOf(A, B), box: bboxOf(ps), sys: 4, n: 21, shell: false, rank: 0, hose: true, seg: hoseId });
  }
}
const FX = [1,0,0], FXN = [-1,0,0], FY = [0,1,0], FZ = [0,0,1];
function onF(n, fn){
  if (GL_REC){ const prev = _GL_DECO_N, prevS = _GL_DECO_SEQ; _GL_DECO_N = CX.N(n); _GL_DECO_SEQ = 0; fn(); _GL_DECO_N = prev; _GL_DECO_SEQ = prevS; return ''; }
  return fvis(n) ? fn() : '';
}
const dc = (ink, n, fn) => ({ ink, deco: () => onF(n, fn) }), sideF = fn => [-1,1].map(sg => onF([0,sg,0], () => fn(sg))).join('');
const rep = (a, b, d, fn) => { let s = ''; for (let v = a; v < b; v += d) s += fn(v); return s; };
function dpoly(pts, col, w = .6, op = 1){
  if (GL_REC){
    const W = pts.map(wpt), n = _GL_DECO_N, ms = _glColSlot(col);
    const seq = min(12, ++_GL_DECO_SEQ), fz = op + (seq * 16);
    _glPushPoly(_GL_CUR.tri[_GL_BUCKET], W, n?n[0]:0, n?n[1]:0, n?n[2]:0, ms + (n ? 512 : 768), fz);
    if (w > 0){
      const eb = _GL_CUR.edge[_GL_BUCKET];
      for (let i = 0; i < W.length; i++) _glPushEdge(eb, W[i], W[(i+1)%W.length], n?n[0]:0, n?n[1]:0, n?n[2]:0, 0,0,0, 0, w, 0, 1 + seq * 4);
    }
    return '';
  }
  const s = shape(pts.map(wpt), col, w);
  return op < 1 ? s.replace('<path', `<path opacity="${op}"`) : s;
}
function dline(pts, w = .6, col = INK){
  if (GL_REC){
    const W = pts.map(wpt), n = _GL_DECO_N, cs = _glColSlot(col), eb = _GL_CUR.edge[_GL_BUCKET], seq = min(12, ++_GL_DECO_SEQ);
    for (let i = 0; i < W.length - 1; i++) _glPushEdge(eb, W[i], W[i+1], n?n[0]:0, n?n[1]:0, n?n[2]:0, 0,0,0, cs, w, 0, 1 + seq * 4);
    return '';
  }
  return `<path d="${pd(pts.map(wpt), false)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const rectX = (x, y0, z0, y1, z1, c, w = .5) => dpoly([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]], c, w);
const rectY = (y, x0, z0, x1, z1, c, w = .5) => dpoly([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]], c, w);
const ellX = (x, cy, cz, ry, rz, n, c, w) => dpoly(on(([u, v]) => [x, u, v], ellUV(cy, cz, ry, rz, n)), c, w);
const ellY = (y, cx, cz, r, n, c, w) => dpoly(on(([u, v]) => [u, y, v], ellUV(cx, cz, r, r, n)), c, w);
const stripes = (y, x0, x1, dx, w, z0, z1, red) => rep(x0, x1, dx, x => rectY(y, x, z0, x+w, z1, red(x) ? RFL : '#f4f1ea', 0));
const gBoxes = ls => ls.forEach(a => gB(...a)), gRods = ls => ls.forEach(a => gR(...a)), bs = (m, w, ink, ls) => ls.forEach(a => gB(...a, m, w, ink));
const rs = (m, w, o, ls) => ls.forEach(a => gR(...a, m, w, o));
