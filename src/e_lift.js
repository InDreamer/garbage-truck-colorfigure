/* 3 上料机构 & 垃圾桶几何 */
const withXf = (xf, nf, fn) => { const T0 = CX.T, N0 = CX.N; CX.T = p => T0(xf(p)); CX.N = n => N0(nf(n)); fn(); CX.T = T0; CX.N = N0; };
const useWorld = n => { use('ch', n); CX.T = CX.N = p => p; CX.off = [0, 0, 0]; };
function buildLifter(st){
  use('lift', 17);
  for (const [y0, y1] of [[11.4,12.6], [37.4,38.6]]) gPr([[4,30],[7.5,30],[10,20],[6,16]], 'y', y0, y1, ORG, { w:.6, ink:1.4 });
  gRods([[[7,12.6,18.5],[7,37.4,18.5],.9,ORG,.6], [[PIV[0],9.6,PIV[1]],[PIV[0],40.4,PIV[1]],.85,ALU,.6]]);
  use('arm', 15);
  bs(ORG, .7, 1.6, [[4,14,6,5.6,15.4,29.4], [4,34.6,6,5.6,36,29.4]]); gB(4, 15.4, 6, 5.6, 34.6, 7.6, ORG, .6, 1.2);
  for (const [y0, y1] of [[10,11.2], [38.8,40]]) gPr([[6.3,28.6],[4.8,29.3],[1.9,24.6],[3.3,23.6]], 'y', y0, y1, ORG, { w:.5, ink:1 });
  use('carr', 14);
  const cz = 21.8 + 2.6*(1 - st.clamp);
  gB(2.6, 13.4, 14, 4, 36.6, 19.6, ORG, .7, dc(1.6, FXN, () => dline([[2.55,14,16.8],[2.55,36,16.8]], .6, ORG.d)));
  bs(ORG, .5, 1, [[3.2,12.6,14.4,6,14,19.2], [3.2,36,14.4,6,37.4,19.2]]);
  bs(ORG, .4, .8, [19.5,23,27,30.5].map(y => [2.6, y-.6, 19.6, 3.6, y+.6, 20.6]));
  rs(ALU, .4, {}, [18.6,31.4].map(y => [[3.1,y,19.6],[3.1,y,cz+.4],.3]));
  gB(1.7, 18.2, cz, 3.9, 31.8, cz+.8, ORG, .5, 1);
  use('arm', 16);
  for (const y of [17,33]) gCyl(wAt('arm',[4.8,y,7.6]), wAt('carr',[4.8,y,14]), .85, 6.4, BLU, { world: true });
  for (const y of [10.6,39.4]) gCyl(wAt('lift',[7.2,y,16.6]), wAt('arm',[2.6,y,24.1]), 1.05, 9, BLU, { world: true });
  const drawBin = (s, b = s) => { const bm = binMat(b); if (GL_REC && CX.fr === 'bin') _GL_BIN_MAT = bm; buildBin(s, binSpec(b), bm, binTypeOf(b.binType).id); _GL_BIN_MAT = null; };
  use('bin', 14); drawBin(st);
  if (st.swapT > 0 && st.swapOld){ use('olb', 14); drawBin({ ...st, lidA:0, binFull:1 }, st.swapOld); }
  if (st.pour > 0 && st.pour < 1 && min(1, st.pour*3)*(1 - max(0, st.pour-.8)*5) > 0){
    const sp = binSpec(st), M = FT.bin([sp.pourX,YC,sp.pourZ]), H = FT.gate([15,YC,22]), rL = sp.L/240, kv = cbrt(rL), cnt = round(9*sqrt(rL));
    useWorld(8);
    for (let i = 0; i < cnt; i++){ const t = (st.clock*1.8+i/cnt)%1, p = [lerp(M[0],H[0],t), M[1]+(rnd(i+5)-.5)*sp.pourSpread, lerp(M[2],H[2],t)-2*t*t], h = (.8+.8*rnd(i))*kv;
      garB(p[0], p[1], p[2]-h, h, h, 2*h, i); }
  }
}
const buildBin = (st, sp, mat, type) => (sp.kind === 'drum' ? buildDrum : buildBox)(st, sp, mat, type);
const sgY = (sg, a, b) => sg > 0 ? [YC+a, YC+b] : [YC-b, YC-a], boxY = (x0, x1, h, z0, z1, m, w, o) => gB(x0, YC-h, z0, x1, YC+h, z1, m, w, o);
const binMark = (type, mat, sc) => (P3, cu, vc) => {
  const pt = (u, v) => P3(cu+u*sc, vc+v*sc), tri = r => [pt(0,r*1.15), pt(-r,-r*.8), pt(r,-r*.8)];
  const plate = (hu, hv, col) => dpoly(on(([u, v]) => P3(u, v), rrUV(cu-hu*sc, vc-hv*sc, cu+hu*sc, vc+hv*sc, .5, 2)), col, .4);
  if (type === 'other') return plate(2.4, 1.5, '#c8cdd2') + dline([pt(-1.6,0), pt(1.6,0)], .5, mat.d);
  if (type === 'recycle') return plate(3.2, 2.4, '#f4f1ea') + dline([...tri(1.6), tri(1.6)[0]], .8, mat.m);
  return type === 'hazard' ? dpoly(tri(3), '#f3c21e', .6) + dline([pt(0,.9), pt(0,-.3)], 1, '#2a2a2a') + dline([pt(0,-1.1), P3(cu,vc-1.1*sc+.05)], 1.1, '#2a2a2a') : '';
};
function binLidMark(type, mat, z, x1, lo, hi){
  const strip = (xa, xb, col) => dpoly([[xa,lo(xa),z],[xb,lo(xb),z],[xb,hi(xb),z],[xa,hi(xa),z]], col, 0);
  if (type === 'hazard') return seqN(6, i => strip(x1-6.4+i, x1-5.4+i, i%2?'#2a2a2c':'#f3c21e')).join('');
  if (type === 'recycle') return strip(x1-2.8, x1-1.6, '#f4f1ea');
  return type === 'other' ? [x1-3, x1-4.2].map(x => dline([[x,lo(x),z], [x,hi(x),z]], .6, mat.d)).join('') : '';
}
const binOpen = (st, hg, fn) => { const la = rad(st.lidA*115); withXf(p => rotXZ(p, hg, la), n => rotN(n, la), fn); };
const mouthDeco = (st, poly, m) => onF(FZ, () => st.lidA > .05 ? dpoly(poly(), '#1f2a1c', .5) + (st.binFull > .1 ? lumps((u,v) => [u,v,m.lz], m.lx0, m.lx1, YC-m.lhy, YC+m.lhy, round(26*st.binFull*m.area/BIN_MOUTH0), 211) : '') : '');

function buildBox(st, sp, mat, type){
  const { bx0, bx1, tx0, tx1, zb, zt, bhy: hb, thy: ht, rr = 0, collar: co, lid: { x0:lx0, x1:lx1, hy:lhy, z0:lz0, z1:lz1, hinge }, lip, mouth, handle } = sp;
  const mark = binMark(type, mat, min(1.6, ht/5.6)), along = z => (z-zb)/(zt-zb), uvY = (x0, x1, h, r = rr) => rrUV(x0, YC-h, x1, YC+h, r, 2);
  const ring = (x0, x1, h, z) => uvY(x0, x1, h).map(([x, y]) => [x, y, z]);
  const slab = (x0, x1, h, z0, z1, w, o) => rr ? gPr(uvY(x0, x1, h), 'z', z0, z1, mat, { ...o, w }) : boxY(x0, x1, h, z0, z1, mat, w, o);
  const markFaces = () => type === 'kitchen' ? '' : onF(FXN, () => mark((u,v) => [bx0+(tx0-bx0)*along(v)-.05, u, v], YC, 11))
    + sideF(sg => mark((u,v) => [u, YC+sg*(hb+(ht-hb)*along(v)+.05), v], (tx0+tx1)/2+1, 11))
    + onF(FX, () => mark((u,v) => [bx1+(tx1-bx1)*along(v)+.05, u, v], YC, 11));
  const lidTop = (ya, yb) => binLidMark(type, mat, lz1+.03, lx1, () => ya, () => yb);
  pushSolid(ring(bx0,bx1,hb,zb).map(wpt), ring(tx0,tx1,ht,zt).map(wpt), mat, .8, { ink: 2, deco: () => onF(FX, () => dline([[tx1-.25,YC-(ht-1.6),6],[tx1-.25,YC+(ht-1.6),6]], .6, mat.d)) + markFaces() }, 2);
  slab(co.x0, co.x1, co.hy, co.z0, co.z1, .6, { ink: 1.3, deco: () => mouthDeco(st, () => uvY(mouth.x0,mouth.x1,mouth.hy,rr?max(.6,rr-.5):0).map(([x,y]) => [x,y,mouth.z]), mouth) });
  boxY(lip.x0, lip.x1, lip.hy, lip.z0, lip.z1, mat, .4, .9);
  if (sp.lidKind === 'flaps') binOpen(st, hinge, () => {
    for (const sg of [-1,1]){ const [y0, y1] = sgY(sg, .3, lhy);
      gB(lx0, y0, lz0, lx1, y1, lz1, mat, .6, type==='kitchen'?1.3:dc(1.3, FZ, () => lidTop(y0+.6, y1-.6)));
      gB(lx1-1.2, y0+1.2, lz1, lx1-.3, y1-1.2, lz1+.5, mat, .4, .9); }
    boxY(lx0, lx1, .3, lz0, lz1-.2, CHS, .3, .8);
  });
  else if (sp.lidKind === 'dome') binOpen(st, hinge, () => {
    const D = sp.dome, xm = (lx0+lx1)/2, len = lx1-lx0, prof = uvY(lx0, lx1, lhy, D.r);
    const lv = [[0,1],[D.sk,1],...[30,55,72,84,90].map(a => [D.sk+D.dh*sin(rad(a)), max(.12,cos(rad(a)))])], ha = xm-.22*len, hb2 = xm+.22*len, hz0 = lz0+1, hz1 = lz0+D.sk-1.2;
    const hatches = () => sideF(sg => dpoly(on(([u,v]) => [u,YC+sg*(lhy+.04),v], rrUV(ha,hz0,hb2,hz1,.7,2)), '#1f2a1c', .4));
    const at = ([dz, k]) => prof.map(([x, y]) => wpt([xm+(x-xm)*k, YC+(y-YC)*k, lz0+dz]));
    for (let i = 0; i < lv.length - 1; i++) pushSolid(at(lv[i]), at(lv[i+1]), mat, .6, i ? { ink: 1.3 } : { ink: 1.3, deco: hatches }, 1.3);
    for (const sg of [-1,1]){ const [y0, y1] = sgY(sg, lhy-.1, lhy+.7); gB(ha-.3, y0, hz1, hb2+.3, y1, hz1+.5, mat, .4, .9); }
  });
  else binOpen(st, hinge, () => slab(lx0, lx1, lhy, lz0, lz1, .6, type==='kitchen'?{ ink:1.3 }:dc(1.3, FZ, () => lidTop(YC-lhy+.6, YC+lhy-.6))));
  for (const { x, r, z, y0: wy0, y1: wy1, axle, fork } of sp.wheelList){
    rs(TYRE, .6, { sides: 16 }, [[YC-wy1,YC-wy0], [YC+wy0,YC+wy1]].map(([y0,y1]) => [[x,y0,z],[x,y1,z],r]));
    if (axle) gR([x,YC-wy0,z], [x,YC+wy0,z], .35, ALU, .4);
    if (fork) for (const sg of [-1,1]){ const [y0, y1] = sgY(sg, hb, wy1); gB(x-1.2, y0, 2*r-.3, x+1.2, y1, 2*r+.4, CHS, .4, .8); }
  }
  if (!sp.noHandle) gR([handle.x,YC-handle.hy,handle.z], [handle.x,YC+handle.hy,handle.z], .45, mat, .4);
  if (sp.side) for (const sg of [-1,1]){
    const z = zt-3, hw = hb+(ht-hb)*along(z), xa = tx0+2.4, xb = tx1-2.6, [y0, y1] = sgY(sg, hw-.05, hw+.55);
    gR([xa,YC+sg*(hw+1),z], [xb,YC+sg*(hw+1),z], .5, mat, .5, { sides: 10 });
    bs(mat, .3, .7, [xa+.6,xb-.6].map(x => [x-.5, y0, z-.45, x+.5, y1, z+.45]));
  }
  if (sp.pedal){
    const xw = z => bx0+(tx0-bx0)*along(z), rx = z => xw(z)-1, zl = 2.2, zh = zt-.4;
    gB(rx(zl)-3.4, YC-2, .3, rx(zl)+.5, YC+2, 1.2, CHS, .5, 1);
    bs(CHS, .3, .7, [zl,zh].map(z => [xw(z)-.6, YC-.7, z-.5, xw(z)+.1, YC+.7, z+.5]));
    gR([rx(zl),YC,1.2], [rx(zh+1),YC,zh+1], .4, ALU, .5, { sides: 10 });
  }
}
function buildDrum(st, sp, mat, type){
  const { lid, lip, plate, mouth, R, zt, cx, n, ap: a, hoops: [h1, h2] } = sp, cs = cos(PI/n);
  const ring = r => seqN(n, i => { const t = (i+.5)/n*2*PI; return [cx+r*cos(t), YC+r*sin(t)]; });
  [[R+.2,0,1],[R,1,h1-.5],[R+.5,h1-.5,h1+.5,{ink:1.2}],[R,h1+.5,h2-.5],[R+.5,h2-.5,h2+.5,{ink:1.2}],[R,h2+.5,zt-1],
   [R+.3,zt-1,zt,{deco: () => mouthDeco(st, () => ring(R-.55).map(([x,y]) => [x,y,zt+.02]), mouth)}]].forEach(([r,z0,z1,o]) => gPr(ring(r), 'z', z0, z1, mat, { w:.4, ink:1.4, ...o }));
  const rc = (R+.3)*cs, lr = sqrt(max(0, (lid.r*cs-.5)**2)), half = x => sqrt(max(0, lr*lr-(x-cx)**2));
  for (const [b, w, ink] of [[plate,.5,1], [lip,.4,.9], [{x0:cx-rc-.8,x1:cx-rc,hy:1.2,z0:zt-1,z1:zt+.8},.4,.8]]) boxY(b.x0,b.x1,b.hy,b.z0,b.z1,mat,w,ink);
  binOpen(st, lid.hinge, () => {
    gPr(ring(lid.r), 'z', lid.z0, lid.z1, mat, { w:.5, ...(type==='kitchen'?{ ink:1.3 }:dc(1.3, FZ, () => binLidMark(type, mat, lid.z1+.03, cx+3.2, x => YC-half(x), x => YC+half(x)))) });
    gR([cx,YC,lid.z1], [cx,YC,lid.knob], .6, mat, .4, { r1:.42, sides:10 });
  });
  if (type !== 'kitchen'){
    const k = R/5.8, vc = (h2+.5+zt-1)/2, pw = 1.5*k, z0 = vc-1.35*k, z1 = vc+1.65*k, mk = binMark(type, mat, .42*k), t = .2;
    boxY(cx-a-t, cx-a+.02, pw, z0, z1, mat, .3, dc(.8, FXN, () => mk((u,v) => [cx-a-t-.03,u,v], YC, vc)));
    for (const sg of [-1,1]){ const [y0, y1] = sgY(sg, a-.02, a+t); gB(cx-pw, y0, z0, cx+pw, y1, z1, mat, .3, dc(.8, [0,sg,0], () => mk((u,v) => [u,YC+sg*(a+t+.03),v], cx, vc))); }
  }
}
