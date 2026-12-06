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
const pushSolid = (A, B, m, w, o, inkDef) => { const pl = [], pts = [...A, ...B]; return push(solid(A, B, m, w, o.sh || tone, pl) + (o.deco ? o.deco() : '') + hullInk(pts, o.ink ?? inkDef), pts, { ...o, planes: pl }); };
function gB(x0, y0, z0, x1, y1, z1, m, w = .8, o = {}){
  if (typeof o === 'number') o = { ink: o };
  const r = z => [[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(wpt);
  return pushSolid(r(z0), r(z1), m, w, o, 1.4);
}
function gPr(prof, axis, c0, c1, m, o = {}){ const mk = c => prof.map(([u, v]) => wpt(axis === 'y' ? [u,c,v] : axis === 'x' ? [c,u,v] : [u,v,c])); return pushSolid(mk(c0), mk(c1), m, o.w ?? .8, o, 2); }
function gR(a, b, r, m, w = .7, o = {}){
  const A = o.world ? a : wpt(a), Bp = o.world ? b : wpt(b); if (hypot(...sub(Bp, A)) < 1e-9) return null;
  const [svg, pts, planes] = rodSolid(A, Bp, r, o.r1 ?? r, o.sides || 14, m, o.sh || toneI, w);
  return push(svg + (o.deco ? o.deco() : ''), pts, { ...o, planes });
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
    const d2 = pd([a, b], false), hp = (col, sw, ex = '') => `<path d="${d2}" fill="none" stroke="${col}" style="stroke-width:${f(sw)}" stroke-linecap="round"${ex}/>`;
    const s = hp(INK, wd*2 + .45) + hp('#2f3a5c', wd*2) + (flow > 0 ? hp('#86c8ff', wd*1.1, ` stroke-dasharray="2.2 2.4" stroke-dashoffset="${f(acc - dir*GST.clock*16)}" opacity="${f(flow)}"`) : '');
    acc += ln;
    const [, u, v] = rodFrame(a, b), hw = wd + .22, ring = e => [[1,1],[-1,1],[-1,-1],[1,-1]].map(([cu, cv]) => V3.map(k => e[k]+hw*(cu*u[k]+cv*v[k])));
    const A = ring(a), B = ring(b), ps = [...A, ...B];
    PARTS.push({ svg: s, pts: ps, planes: planesOf(A, B), box: bboxOf(ps), sys: 4, n: 21, shell: false, rank: 0, hose: true, seg: hoseId });
  }
}
const FX = [1,0,0], FXN = [-1,0,0], FY = [0,1,0], FZ = [0,0,1];
const onF = (n, fn) => fvis(n) ? fn() : '', dc = (ink, n, fn) => ({ ink, deco: () => onF(n, fn) }), sideF = fn => [-1,1].map(sg => onF([0,sg,0], () => fn(sg))).join('');
const rep = (a, b, d, fn) => { let s = ''; for (let v = a; v < b; v += d) s += fn(v); return s; };
const dpoly = (pts, col, w = .6) => shape(pts.map(wpt), col, w);
const dline = (pts, w = .6, col = INK) => `<path d="${pd(pts.map(wpt), false)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const rectX = (x, y0, z0, y1, z1, c, w = .5) => dpoly([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]], c, w);
const rectY = (y, x0, z0, x1, z1, c, w = .5) => dpoly([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]], c, w);
const ellX = (x, cy, cz, ry, rz, n, c, w) => dpoly(on(([u, v]) => [x, u, v], ellUV(cy, cz, ry, rz, n)), c, w);
const ellY = (y, cx, cz, r, n, c, w) => dpoly(on(([u, v]) => [u, y, v], ellUV(cx, cz, r, r, n)), c, w);
const stripes = (y, x0, x1, dx, w, z0, z1, red) => rep(x0, x1, dx, x => rectY(y, x, z0, x+w, z1, red(x) ? RFL : '#f4f1ea', 0));
const gBoxes = ls => ls.forEach(a => gB(...a)), gRods = ls => ls.forEach(a => gR(...a)), bs = (m, w, ink, ls) => ls.forEach(a => gB(...a, m, w, ink));
const rs = (m, w, o, ls) => ls.forEach(a => gR(...a, m, w, o));
