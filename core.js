/* Colorfigures core (truck subset) */
const { PI, cos, sin, abs, min, max, round, floor, ceil, hypot, sqrt, sign, atan, SQRT2, cbrt } = Math;
const M = (l, m, d) => ({ l, m, d }), mList = s => s.split(' ').map(t => M(...t.split(',').map(c => '#'+c)));
const [METAL, CLEAR, CERAMIC, DARK] = mList('eef0f0,c6ccce,8f989b e4f2f4,c4dfe4,97b9c0 fbfaf3,e3e0d2,bdb8a6 55504a,3d3935,272421');
const INK = '#231e16', SHADOW = '#41538f', rad = d => d*PI/180, C = cos(PI/6), S = sin(PI/6), YAW0 = 45, PITCH0 = atan(1/SQRT2)*180/PI, CAM_K = sqrt(1.5), INK_REF_VB = 585;
const V3 = [0,1,2], clamp = (v, lo, hi) => max(lo, min(hi, v)), hex2 = n => round(n).toString(16).padStart(2,'0');
const seqN = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const ARROWS = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,1], ArrowDown:[0,-1] };
let OX = 0, OY = 0, RC = [0,0], RCZ = 0, YAW = YAW0, PITCH = PITCH0, CAM_R, CAM_U, CAM_V, CAM_D, INK_K = 1, L = [0,0,1], SH = [0,0];
const camBasis = (y, p) => { const t = rad(y), q = rad(p), ct = cos(t), st = sin(t), cp = cos(q), s = sin(q); return { R:[st,-ct,0], U:[-s*ct,-s*st,cp], V:[cp*ct,cp*st,s] }; };
const CAM_B0 = camBasis(YAW0, PITCH0);
let RV00=1,RV01=0,RV02=0,RV10=0,RV11=1,RV12=0,RV20=0,RV21=0,RV22=1;
function setCam(yaw, pitch){
  YAW = Number.isFinite(yaw) ? yaw : YAW0; PITCH = clamp(Number.isFinite(pitch) ? pitch : PITCH0, 6, 78);
  ({ R: CAM_R, U: CAM_U, V: CAM_V } = camBasis(YAW, PITCH)); CAM_D = [-CAM_U[0], -CAM_U[1], -CAM_U[2]];
  const br = CAM_B0.R, bu = CAM_B0.U, bv = CAM_B0.V;
  RV00 = br[0]*CAM_R[0]+bu[0]*CAM_U[0]+bv[0]*CAM_V[0]; RV01 = br[0]*CAM_R[1]+bu[0]*CAM_U[1]+bv[0]*CAM_V[1]; RV02 = br[0]*CAM_R[2]+bu[0]*CAM_U[2]+bv[0]*CAM_V[2];
  RV10 = br[1]*CAM_R[0]+bu[1]*CAM_U[0]+bv[1]*CAM_V[0]; RV11 = br[1]*CAM_R[1]+bu[1]*CAM_U[1]+bv[1]*CAM_V[1]; RV12 = br[1]*CAM_R[2]+bu[1]*CAM_U[2]+bv[1]*CAM_V[2];
  RV20 = br[2]*CAM_R[0]+bu[2]*CAM_U[0]+bv[2]*CAM_V[0]; RV21 = br[2]*CAM_R[1]+bu[2]*CAM_U[1]+bv[2]*CAM_V[1]; RV22 = br[2]*CAM_R[2]+bu[2]*CAM_U[2]+bv[2]*CAM_V[2];
}
setCam(YAW0, PITCH0);
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
const avg = ps => { let x = 0, y = 0, z = 0; const l = ps.length; for (let i = 0; i < l; i++){ x += ps[i][0]; y += ps[i][1]; z += ps[i][2]; } return [x/l, y/l, z/l]; };
const rotV = n => [RV00*n[0]+RV01*n[1]+RV02*n[2], RV10*n[0]+RV11*n[1]+RV12*n[2], RV20*n[0]+RV21*n[1]+RV22*n[2]];
const yawTurn = ([x, y]) => { const t = rad(YAW-YAW0), c = cos(t), s = sin(t); return [x*c-y*s, x*s+y*c]; };
const P = (x, y, z) => { const qx = x-RC[0], qy = y-RC[1], qz = z-RCZ; return [CAM_K*(qx*CAM_R[0]+qy*CAM_R[1]+qz*CAM_R[2])+(RC[0]-RC[1])*C+OX, CAM_K*(qx*CAM_D[0]+qy*CAM_D[1]+qz*CAM_D[2])+(RC[0]+RC[1])*S-RCZ+OY]; };
const Dv = (x, y, z) => [CAM_K*(x*CAM_R[0]+y*CAM_R[1]+z*CAM_R[2]), CAM_K*(x*CAM_D[0]+y*CAM_D[1]+z*CAM_D[2])], depthOf = p => p[0]*CAM_V[0]+p[1]*CAM_V[1]+p[2]*CAM_V[2], boxMid = b => [(b[0][0]+b[1][0])*.5,(b[0][1]+b[1][1])*.5,(b[0][2]+b[1][2])*.5];
const sepOrder = (p, q) => {
  const pb = p.box, qb = q.box; if (!pb || !qb) return 0;
  if (pb[1][0] <= qb[0][0]+1e-6) return CAM_V[0]>=0?-1:1; if (qb[1][0] <= pb[0][0]+1e-6) return CAM_V[0]>=0?1:-1;
  if (pb[1][1] <= qb[0][1]+1e-6) return CAM_V[1]>=0?-1:1; if (qb[1][1] <= pb[0][1]+1e-6) return CAM_V[1]>=0?1:-1;
  if (pb[1][2] <= qb[0][2]+1e-6) return CAM_V[2]>=0?-1:1; if (qb[1][2] <= pb[0][2]+1e-6) return CAM_V[2]>=0?1:-1;
  return 0;
};
const f = v => v.toFixed(1), sp = pts => 'M'+pts.map(q => f(q[0])+' '+f(q[1])).join('L')+'Z';
const pd = (pts, close = true) => 'M'+pts.map(p => { const q = P(...p); return f(q[0])+' '+f(q[1]); }).join('L')+(close?'Z':'');
const arcUV = (cu, cv, r, a0, a1, n = 7) => seqN(n+1, i => { const a = rad(a0+(a1-a0)*i/n); return [cu+r*cos(a), cv+r*sin(a)]; });
const rrUV = (u0, v0, u1, v1, r, n = 7) => r <= 0 ? [[u0,v0],[u1,v0],[u1,v1],[u0,v1]] : [...arcUV(u1-r,v0+r,r,-90,0,n), ...arcUV(u1-r,v1-r,r,0,90,n), ...arcUV(u0+r,v1-r,r,90,180,n), ...arcUV(u0+r,v0+r,r,180,270,n)];
const ellUV = (cu, cv, ru, rv, n = 24) => seqN(n, i => { const a = i/n*2*PI; return [cu+ru*cos(a), cv+rv*sin(a)]; });
const PZ = z => ([u, v]) => [u, v, z], on = (plane, uv) => uv.map(plane);

const HEX2 = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
const RGB_CACHE = new Map();
function rgbOf(c){
  let r = RGB_CACHE.get(c); if (r) return r;
  const h = c.length === 4 ? '#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3] : c;
  const n = parseInt(h.slice(1), 16);
  r = [(n>>16)&255, (n>>8)&255, n&255];
  if (RGB_CACHE.size < 2048) RGB_CACHE.set(c, r);
  return r;
}
const vis = n => n[0]*CAM_V[0]+n[1]*CAM_V[1]+n[2]*CAM_V[2] > 1e-6/sqrt(3), LIN = norm([.6,.2,1]);
const smooth = (a, b, x) => { const k = clamp((x-a)/(b-a), 0, 1); return k*k*(3-2*k); };
const step3 = (d, hi, lo, m) => { const a = smooth(hi-.18,hi+.18,d), b = smooth(lo-.18,lo+.18,d); return a>=1?m.l:b<=0?m.d:a>0?mix(m.m,m.l,a):b<1?mix(m.d,m.m,b):m.m; };
const tone = (n, m) => step3((RV00*n[0]+RV01*n[1]+RV02*n[2])*L[0]+(RV10*n[0]+RV11*n[1]+RV12*n[2])*L[1]+(RV20*n[0]+RV21*n[1]+RV22*n[2])*L[2], -.15, -.45, m);
const toneI = (n, m) => step3((RV00*n[0]+RV01*n[1]+RV02*n[2])*LIN[0]+(RV10*n[0]+RV11*n[1]+RV12*n[2])*LIN[1]+(RV20*n[0]+RV21*n[1]+RV22*n[2])*LIN[2], .6, .05, m);
const mix = (a, b, t) => {
  const A = rgbOf(a), B = rgbOf(b), u = clamp(t, 0, 1), v = 1 - u;
  return '#' + HEX2[round(A[0]*v+B[0]*u)] + HEX2[round(A[1]*v+B[1]*u)] + HEX2[round(A[2]*v+B[2]*u)];
};
const matOf = hex => M(hex, mix(hex,'#000000',.16), mix(hex,'#000000',.42)), ease = t => t<.5 ? 2*t*t : 1-(-2*t+2)**2/2;

const RND = 'stroke-linejoin="round" stroke-linecap="round"', strk = w => `stroke="${INK}" stroke-width="${w}" ${RND}`;
const ink = (d, w = 1) => `<path d="${d}" fill="none" ${strk(w)}/>`;
const fill = (d, c) => `<path d="${d}" fill="${c}" />`;
const face = (d, c) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".7" stroke-linejoin="round"/>`;
const shape = (pts, c, w = .9) => `<path d="${pd(pts)}" fill="${c}"${w ? ' '+strk(w) : ''}/>`;
function quads(A, B, fn, pl){
  const n = A.length, cen = avg(A.concat(B)); let s = '';
  for (let i = 0; i < n; i++){
    const a0 = A[i], a1 = A[(i+1)%n], b1 = B[(i+1)%n], b0 = B[i];
    let nr = norm(cross(sub(a1,a0), sub(b0,a0))); if (!isFinite(nr[0])) continue;
    if (dot(nr, sub(a0,cen)) < 0) nr = nr.map(v => -v);
    if (pl) pl.push([nr, dot(nr, a0)]);
    if (fn && vis(nr)) s += fn([a0,a1,b1,b0], nr);
  }
  return s;
}
function hull(pts){
  const n = pts.length; if (n <= 1) return pts.slice();
  const a = pts.slice().sort((p, q) => p[0]-q[0] || p[1]-q[1]);
  const lo = [], up = [];
  for (let i = 0; i < n; i++){
    const p = a[i];
    while (lo.length >= 2){ const o = lo[lo.length-2], b = lo[lo.length-1]; if ((b[0]-o[0])*(p[1]-o[1])-(b[1]-o[1])*(p[0]-o[0]) <= 0) lo.pop(); else break; }
    lo.push(p);
  }
  for (let i = n - 1; i >= 0; i--){
    const p = a[i];
    while (up.length >= 2){ const o = up[up.length-2], b = up[up.length-1]; if ((b[0]-o[0])*(p[1]-o[1])-(b[1]-o[1])*(p[0]-o[0]) <= 0) up.pop(); else break; }
    up.push(p);
  }
  lo.pop(); up.pop();
  for (let i = 0; i < up.length; i++) lo.push(up[i]);
  return lo;
}
const hullInk = (pts3, w = 1.4) => {
  const h = hull(pts3.map(p => P(...p))); let a = 0, per = 0;
  for (let i = 0; i < h.length; i++){ const p = h[i], q = h[(i+1)%h.length]; a += p[0]*q[1]-q[0]*p[1]; per += hypot(q[0]-p[0], q[1]-p[1]); }
  return ink(sp(h), min(w, .9+20*(per?abs(a)/per/(INK_K*INK_REF_VB):0)));
};
const rodFrame = (a, b) => { const d = norm(sub(b,a)), u = norm(cross(d, abs(d[2])<.9?[0,0,1]:[1,0,0])); return [d, u, cross(d,u)]; };
const rodSolid = (a, b, r, r1, n, m, shade, w) => {
  const [d, u, v] = rodFrame(a, b), ring = (p, rr) => seqN(n, i => { const t = i/n*2*PI, c = cos(t)*rr, s2 = sin(t)*rr; return V3.map(k => p[k]+u[k]*c+v[k]*s2); });
  const A = ring(a, r), B = ring(b, r1), pts = [...A, ...B], dn = d.map(x => -x), pl = [[d, dot(d, B[0])], [dn, dot(dn, A[0])]], capB = vis(d), cap = capB?B:A, cn = capB?d:dn;
  return [quads(A, B, (q, nr) => face(pd(q), shade(nr, m)), pl) + (max(r,r1)>0 ? fill(pd(cap), shade(cn,m))+ink(pd(cap), w*.8) : '') + hullInk(pts, w), pts, pl];
};
const txM = (o, U, V) => (U[0]*V[1]-U[1]*V[0]) <= .02*hypot(...U)*hypot(...V) ? `matrix(0 0 0 0 ${f(o[0])} ${f(o[1])})` : `matrix(${U[0].toFixed(4)} ${U[1].toFixed(4)} ${V[0].toFixed(4)} ${V[1].toFixed(4)} ${f(o[0])} ${f(o[1])})`;
const castShadow = (pts3, z0 = 0) => { const [sx, sy] = yawTurn(SH), k = .45/.85; return fill(sp(hull(pts3.map(([x,y,z]) => P(x+(z-z0)*sx*k, y+(z-z0)*sy*k, z0)))), SHADOW); };
const inkScale = svg => INK_K === 1 ? svg : svg.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${(+w*INK_K).toFixed(2)}"`);
const $ = id => document.getElementById(id), qs = (s, p = document) => p.querySelector(s), pressed = (el, v) => el.setAttribute('aria-pressed', v);
const onEv = (el, evs, fn) => evs.split(' ').forEach(e => el.addEventListener(e, fn));
const mkEl = (tag, props = {}, par) => { const e = Object.assign(document.createElement(tag), props); if (par) par.appendChild(e); return e; };

const CORE_CSS = `*{box-sizing:border-box}html,body{margin:0;height:100%}
body,.actions,.stats,.skp,.ctl{display:flex;flex-direction:column}
body{background:#f2efe7;overflow-x:hidden;color:#231e16;font:13px/1.4 ui-monospace,Menlo,monospace;align-items:center;padding:24px 16px 32px}
header,.stage,.controls,.figwrap,#fig{width:100%;max-width:760px}header h1{font-size:13px;font-weight:600;margin:0}
.figwrap{position:relative;margin:4px 0 8px}#glc{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;filter:url(#hand)}.figwrap.moving #glc,#fig.moving #art{filter:none}
#fig{position:relative;height:auto;display:block;margin:0;overflow:visible;cursor:grab}#fig,.skp{user-select:none}#fig,.skp .sv,.skp .hue{touch-action:none}#fig.drag{cursor:grabbing}#fig [data-ps],button{cursor:pointer}.tg2,#fig .tag,.toast,.skp .kn{pointer-events:none}html.nolabels #fig .tag,.chips{display:none}
.stage,.stepwrap,.skp .sv,.skp .hue{position:relative}.actions,.toast,.stats,.vset,.chips,.skp .kn{position:absolute}
.actions,.stats,.vset{top:4px;z-index:2}.actions{left:0;align-items:flex-start;gap:8px;max-width:220px}
button,.toast,.chip,.skt,.skp input,.skp .sv,.skp .hue{border:1.5px solid #231e16;border-radius:8px}
.toast,.chip,.skt,.act,.chips,.skp input{background:#f2efe7}.toast,.chip,.skt{font-size:11.5px;box-shadow:2px 2px 0 #231e16}
.toast,.chips{z-index:3}.toast{left:0;padding:4px 9px;opacity:0;max-width:240px}.toast.show{opacity:1}
.stats,.vset{right:0}.stats{align-items:flex-end;gap:10px;text-align:right}
.stat .k{font:700 11px/1.4 inherit;color:#857d6e}.stat .v{font:800 34px/1.05 inherit}.stat.small .v{font-size:20px}
.vset,.row,.stepwrap,.skp .tabs,.skp .hx,.stepwrap.open .chips{display:flex}.vset,.row,.chips{gap:6px;flex-wrap:wrap}.stepwrap,.skp .hx{align-items:center;gap:8px}
button,.skp input{font:inherit;color:#231e16}button{background:0;border-radius:999px;padding:5px 14px}
.act,.chip,.skt{white-space:nowrap}.act .car{margin-left:6px;font-size:10px}button[aria-pressed=true],.chip.current{background:#231e16;color:#f2efe7}
.chips{border:2px solid #231e16;border-radius:12px;box-shadow:3px 3px 0 #231e16;padding:8px;width:max-content;max-width:min(300px,62vw);left:calc(100% + 10px);top:-4px}
.chip,.skt{font-weight:700;padding:4px 8px}.chip:hover{background:#93d3b0}.chip.current:hover{background:#231e16}
.dot,.skp .kn{border-radius:50%}.dot{display:inline-block;width:9px;height:9px;border:1.2px solid #231e16;margin-right:6px;vertical-align:-1px;background:#ccc}
.chip.current .dot,.skt[aria-pressed=true] .dot{border-color:#f2efe7}.chiph,.chips .pnl{flex:0 0 100%}.chiph{font-size:10.5px;color:#857d6e;margin:2px 0 -2px}.chips .pnl,.skt,.skp input{min-width:0}
.skp{width:276px;max-width:100%;gap:7px}.skp .tabs{gap:5px}.skt{flex:1 1 0;padding:4px 3px}.skt .dot{margin-right:4px}
.skp .sv,.skp .hue{cursor:crosshair}.skp .sv{height:128px;background:linear-gradient(0deg,#000,#0000),linear-gradient(90deg,#fff,hsl(var(--h,120),100%,50%))}
.skp .hue{height:18px;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
.skp .kn{width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #fff;box-shadow:0 0 0 1.5px #231e16}
.skp .hue .kn{top:50%;height:22px;width:10px;margin:-11px 0 0 -5px;border-radius:5px}.skp .hx .dot{width:22px;height:22px;margin:0;flex:none}
.skp input{flex:1;font-size:12px;padding:3px 7px;text-transform:lowercase}.skp input.bad{border-color:#d93a2e;background:#fbe4e1}
.controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px 28px;border-top:1px solid #ddd6c8;padding-top:16px}
.ctl{gap:6px}.ctl label{color:#857d6e;font-size:11px}input[type=range]{width:100%;accent-color:#231e16}
@media (max-width:560px){body{padding:14px 12px 24px}.actions,.stats{flex-direction:row}.actions,.chips{max-width:none}.actions{position:relative;flex-wrap:wrap;gap:6px;margin:6px 0 4px}.act{font-size:12px;padding:4px 11px}.stats,.vset,.stepwrap{position:static}.stats{justify-content:flex-end;gap:18px;margin-bottom:4px}.vset{margin:4px 0}.chips{left:0;right:0;width:auto;top:calc(100% + 8px)}.skp{width:100%}}`;

addEventListener('error', e => { const d = document.documentElement.dataset; d.errors = (d.errors || '') + ' ' + e.message + ';'; });

function mountFigure(cfg){
  const cl = document.documentElement.classList, st = cfg.state, q = new URLSearchParams(location.search);
  document.title = cfg.title; mkEl('style', { textContent: CORE_CSS }, document.head);
  document.body.innerHTML = `<header><h1>Fig. ${cfg.fig} — ${cfg.title}</h1></header><div class="stage"><div class="actions" id="btns"></div><div class="stats" id="stats"></div><div class="vset"><button class="act" id="xrb">透视</button><button class="act" id="lblb">标签</button></div><div class="toast" id="toast"></div><div class="figwrap" id="figwrap"><canvas id="glc"></canvas><svg id="fig"><defs id="fdefs"></defs><g id="art" filter="url(#hand)"></g></svg></div></div><div class="controls"><div class="ctl"><label for="wb">手绘抖动</label><input id="wb" type="range" min="0" max="7" step=".1" value="2.4"></div><div class="ctl"><label>视角</label><div class="row"><button id="vreset">正面视角</button><button id="vspin" aria-pressed="false">自动旋转</button></div></div></div>`;
  if (q.get('labels') !== '1') cl.add('nolabels');
  st.xr = st.xrT = q.get('xr') === '1' ? 1 : 0; cfg.params(st, q);

  const [W, D, H] = cfg.size; OX = OY = 0; RC = cfg.center; RCZ = H/2; setCam(YAW0, PITCH0);
  const pts = [0,W].flatMap(x => [0,D].flatMap(y => [0,H].map(z => P(x,y,z)))), [xs, ys] = [0,1].map(i => pts.map(p=>p[i]));
  const x0 = min(...xs), y0 = min(...ys), bw = max(...xs)-x0, bh = max(...ys)-y0, vbW = max(bw/.74, bh/.88/.75), vbH = vbW*.75;
  OX = (vbW-bw)/2+vbW*.06-x0; OY = vbH*.04-y0;
  const [svg, art, statsEl, toast, btns, vsp, xb, lb, fwrap] = 'fig art stats toast btns vspin xrb lblb figwrap'.split(' ').map($), scl = svg.classList, fwcl = fwrap.classList;
  svg.setAttribute('viewBox', `0 0 ${f(vbW)} ${f(vbH)}`); INK_K = vbW/INK_REF_VB;
  $('fdefs').innerHTML = `<filter id="hand" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency="${(.045/INK_K).toFixed(4)}" numOctaves="2" seed="4" result="w"/><feDisplacementMap id="wob" in="SourceGraphic" in2="w" scale="${(2.4*INK_K).toFixed(2)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

  const ui = { st }, syncBtn = [], steps = new Set(), under = (el, pad) => (el.offsetTop+el.offsetHeight+pad)+'px';
  let flashT = 0, driving = false, lastT = 0, fbT = 0, raf = 0, gen = 0, drag = null, spin = false, camAnim = 0, spinGen = 0;
  ui.render = () => {
    const out = cfg.scene(st);
    if (out !== null) art.innerHTML = inkScale(out);
    const sk = st.load + '|' + st.binStyle + '|' + st.binSize + '|' + st.binType;
    if (statsEl._k !== sk){
      statsEl._k = sk;
      const s = cfg.stats(st).map(x => `<div class="stat${x.small?' small':''}"><div class="k">${x.label}</div><div class="v">${x.value}</div></div>`).join('');
      if (statsEl._h !== s) statsEl.innerHTML = statsEl._h = s;
    }
    for (let i = 0; i < syncBtn.length; i++) syncBtn[i]();
  };
  ui.flash = (text, ms = 1600) => {
    toast.textContent = text; toast.style.top = under(btns, 8);
    toast.classList.add('show'); clearTimeout(flashT); flashT = setTimeout(() => { toast.classList.remove('show'); ui.invalidate(); }, ms);
  };
  const motion = () => { const mv = steps.size > 0 || !!drag?.moved; scl.toggle('moving', mv); fwcl.toggle('moving', mv); };
  const frame = id => {
    if (!driving || id !== gen) return;
    driving = false; cancelAnimationFrame(raf); clearTimeout(fbT);
    const now = performance.now(), dt = clamp((now-lastT)/1000, 0, .05); lastT = now;
    for (const s of [...steps]) if (s(dt) === false) steps.delete(s);
    motion(); ui.render(); if (steps.size) drive();
  };
  const drive = () => { if (driving) return; driving = true; const id = ++gen; raf = requestAnimationFrame(() => frame(id)); fbT = setTimeout(() => frame(id), 60); };
  ui.animate = step => { if (!steps.size && !driving) lastT = performance.now(); steps.add(step); motion(); drive(); };
  ui.invalidate = drive;
  ui.camTo = (y, p, ms = 700) => {
    const y0 = YAW, p0 = PITCH, dy = ((y-y0+180)%360+360)%360-180, id = ++camAnim; let t = 0;
    ui.animate(dt => { if (id !== camAnim) return false; t += dt*1000; const k = min(1, t/ms), e = ease(k); setCam(y0+dy*e, p0+(p-p0)*e); return k < 1; });
  };

  onEv(svg, 'pointerdown', e => {
    if (e.button || e.isPrimary === false || drag) return;
    const { pointerId:id, clientX:x, clientY:y } = e, g = e.target.closest('[data-ps]'), t = e.target.closest('[data-title]');
    camAnim++; drag = { id, x, y, lx:x, ly:y, d:0, moved:false, yaw:YAW, pitch:PITCH, k:g?+g.dataset.ps:0, n:g?+g.dataset.pn:0, title:t?+t.dataset.title:0 };
    scl.add('drag'); try { svg.setPointerCapture(id); } catch {}
  });
  onEv(svg, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { clientX:x, clientY:y } = e; drag.d += hypot(x-drag.lx, y-drag.ly); drag.lx = x; drag.ly = y;
    if (drag.d <= 5 && !drag.moved) return;
    drag.moved = true; motion(); const k = 300/svg.getBoundingClientRect().width;
    setCam(drag.yaw+(x-drag.x)*.55*k, drag.pitch+(y-drag.y)*.35*k); ui.invalidate();
  });
  const endDrag = (e, tap) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; scl.remove('drag'); motion();
    if (tap && !d.moved && d.d+hypot(e.clientX-d.lx, e.clientY-d.ly) <= 5){ cfg.onTap(d); ui.invalidate(); }
  };
  onEv(svg, 'pointerup pointercancel lostpointercapture', e => endDrag(e, e.type === 'pointerup'));
  onEv(svg, 'dblclick', () => ui.camTo(YAW0, PITCH0));
  addEventListener('keydown', e => { const k = ARROWS[e.key];
    if (k && !/input|textarea/i.test(e.target.tagName)){ e.preventDefault(); ui.camTo(YAW+k[0]*15, PITCH+k[1]*8, 260); } });
  $('vreset').onclick = () => { spin = false; spinGen++; pressed(vsp, false); ui.camTo(YAW0, PITCH0); };
  vsp.onclick = () => { spin = !spin; pressed(vsp, spin); camAnim++; const id = ++spinGen;
    if (spin) ui.animate(dt => { if (!spin || id !== spinGen) return false; if (!drag) setCam(YAW+dt*18, PITCH); return true; }); };
  pressed(xb, !!st.xrT); xb.onclick = cfg.onXr;
  pressed(lb, !cl.contains('nolabels'));
  lb.onclick = () => { cl.toggle('nolabels'); pressed(lb, !cl.contains('nolabels')); cfg.onLbl(); };
  if (q.has('yaw') || q.has('pitch')) setCam(+(q.get('yaw') ?? YAW0), +(q.get('pitch') ?? PITCH0));

  const closeChips = () => document.querySelectorAll('.stepwrap.open').forEach(w => w.classList.remove('open'));
  document.addEventListener('click', closeChips);
  for (const b of cfg.buttons){
    const wrap = mkEl('div', { className:'stepwrap' }, btns);
    const el = mkEl('button', { className:'act', innerHTML:`${b.swatch?'<i class="dot"></i>':''}${b.label}${b.choices?'<span class="car">▾</span>':''}` }, wrap);
    if (b.swatch){ const dot = qs('.dot', el); syncBtn.push(() => { const c = b.swatch(st); if (dot._c !== c){ dot._c = c; dot.style.background = c; } }); }
    if (!b.choices){ el.onclick = () => { closeChips(); b.onClick(st, ui); ui.invalidate(); }; continue; }
    const chips = mkEl('div', { className:'chips' }, wrap);
    el.onclick = e => {
      e.stopPropagation(); const wc = wrap.classList, open = !wc.contains('open'); closeChips(); if (!open) return;
      chips.innerHTML = '';
      for (const c of b.choices(st)){
        if (c.heading){ mkEl('div', { className:'chiph', textContent:c.heading }, chips); continue; }
        const ch = mkEl('button', { className:'chip'+(c.current?' current':''), innerHTML:(c.swatch?`<i class="dot" style="background:${c.swatch}"></i>`:'')+c.label }, chips);
        if (c.current) pressed(ch, 'true');
        ch.onclick = ev => { ev.stopPropagation(); closeChips(); if (c.current) return ui.flash(`${c.label} — already set`); c.onClick(st, ui); ui.invalidate(); };
      }
      if (b.panel){ const pn = b.panel(st, ui); pn.classList.add('pnl'); onEv(pn, 'pointerdown click', ev => ev.stopPropagation()); chips.appendChild(pn); }
      wc.add('open');
    };
  }
  const vset = qs('.vset'), place = () => { vset.style.top = under(statsEl, 10); };
  place(); new ResizeObserver(place).observe(statsEl);
  $('wb').oninput = e => $('wob').setAttribute('scale', (e.target.value*INK_K).toFixed(2));
  window.__st = st; const a = rad(105); SH = [.85*cos(a),.85*sin(a)]; L = norm([-SH[0],-SH[1],1]);
  ui.render(); return ui;
}
