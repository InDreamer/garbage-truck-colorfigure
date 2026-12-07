/* 2 垃圾箱: box, ejector, tailgate with packer, refuse */
const GAR = ['#8a6a45','#6f7a52','#c9bc98','#3d3f45','#e2ddcf','#5d86a8','#a0583c','#d4a84a'];
const rnd = i => { const x = sin(i*127.1 + 311.7)*43758.5453; return x - floor(x); };
const GARM = d => M(mix('#9b7d55','#5e4a33',d), mix('#7d6243','#4a3a28',d), mix('#4f3d29','#2c2218',d));
function lumps(plane, u0, u1, v0, v1, cnt, seed){
  let s = '';
  for (let i = 0; i < cnt; i++){
    const u = lerp(u0, u1, rnd(seed+i*3)), v = lerp(v0, v1, rnd(seed+i*3+1)), r = .6 + 1.1*rnd(seed+i*3+2);
    const ru = min(r, u-u0, u1-u), rv = min(r*.75, v-v0, v1-v);
    if (ru >= .25 && rv >= .25) s += dpoly(ellUV(u, v, ru, rv, 7).map(([a, b]) => plane(a, b)), GAR[(seed+i)%GAR.length], .3);
  }
  return s;
}
const garB = (x, y, z, hx, hy, hz, ci) => gB(x-hx, y-hy, z, x+hx, y+hy, z+hz, matOf(GAR[ci%GAR.length]), .3, .5);
function heap(c, n, r, seed, sc = 1){
  for (let i = 0; i < n; i++){
    const a = rnd(seed+i)*2*PI, rr = r*sqrt(rnd(seed+i+40)), h = (.9 + rnd(seed+i+80)*1.4)*sc;
    garB(c[0]+rr*cos(a), c[1]+rr*sin(a)*2.2, c[2]+rnd(seed+i+120)*r*.5, h*.6, h*.7, h, seed+i);
  }
}
function buildBody(st){
  const ej = st.ej;
  use('body', 8); bs(GRND, .6, 1.2, [[BX0+1,16.4,RZ1,BX1,18.4,BZ0], [BX0+1,31.6,RZ1,BX1,33.6,BZ0]]);
  use('body', 8, { shell: true });
  gBoxes([[42.6,2,BZ0,BX1-1,48,BZ0+1,GRND,.7,1.6], [42.6,2,BZ1-1,BX1-1,48,BZ1,GRN,.7,1.8], [40.6,1.2,BZ1-1.2,42.6,48.8,BZ1+.6,GRN,.7,1.3],
    [BX1-1,1.2,BZ0,BX1,48.8,BZ1,GRN,.8,dc(2.2,FX,() => [10,25,40].map(yy => dline([[BX1+.05,yy,BZ0+1],[BX1+.05,yy,BZ1-1]], .9, GRN.d)).join(''))]]);
  bs(GRND, .5, .9, [56,76,96,116].map(x => [x-.7, 2, BZ1, x+.7, 48, BZ1+.7]));
  bs(GRND, .5, 1, [4.5,45.5].map(yy => [38.5, yy-1, BZ1-.4, 43, yy+1, 66.2]));
  for (const [y0, y1] of [[1.2,3], [47,48.8]]){ const lo = y0 < YC, [ya, yb] = lo ? [1.2,2] : [48,48.8];
    gBoxes([[40.6,y0,BZ0-.5,42.6,y1,BZ1+.6,GRN,.7,1.4], [42.6,ya,BZ1-2.5,BX1-1,yb,BZ1,GRND,.6,1.1],
      [42.6,ya,BZ0,BX1-1,yb,BZ0+2.5,GRND,.6,dc(1.1,[0,lo?-1:1,0],() => stripes(lo?1.15:48.85, 46, 132, 6, 3, BZ0+.6, BZ0+1.9, x => (x/6)%2 < 1))]]); }
  use('body', 8);
  bs(matOf(AMB), .3, .5, [60,90,120].flatMap(x => [.8,48.8].map(yy => [x-.8, yy, 24, x+.8, yy+.4, 25])));
  for (const [y0, y1] of [[.2,13.6], [36.4,49.8]]) gBoxes([[49,y0,22.3,102,y1,22.9,CHS,.5,1.2], [101.4,y0,16,102,y1,22.3,CHS,.4,.9], [49,y0,15,49.6,y1,22.3,CHS,.4,.9], [48.8,y0+.5,5.5,49.3,y1-.5,15,RUB,.4,.9]]);
  for (const [y0, y1, sg] of [[2,3,-1], [47,48,1]]){
    use('body', 11, { shell: true, pull: [0, 14*sg, 0] });
    gB(42.6, y0, BZ0+1, BX1-1, y1, BZ1-1, GRN, .8, dc(2, [0,sg,0], () => stripes(sg>0?48.05:1.95, 44, 131, 5.4, 2.7, 28, 29.3, x => round(x/5.4)%2)));
    bs(GRND, .5, 1, [52,66,80,94,108,122].map(x => [x-.7, sg>0?48:1.2, BZ0+2.5, x+.7, sg>0?48.8:2, BZ1-2.5]));
  }
  use('body', 10);
  gB(ej, 3.2, BZ0+1.1, ej+1.2, 46.8, BZ1-1.4, GRND, .8, dc(2, FXN, () => [12,25,38].map(yy => dline([[ej-.05,yy,BZ0+2],[ej-.05,yy,BZ1-2.4]], .8, GRN.d)).join('')));
  bs(GRN, .5, .9, [10,40].map(yy => [ej+1.2, yy-1, BZ0+2, ej+3.4, yy+1, BZ1-2.5]));
  bs(ALU, .4, .8, [[3.2,6.4],[43.6,46.8]].map(([y0,y1]) => [ej-1, y0, BZ0+1, ej+6, y1, BZ0+2.6]));
  gB(BX1-2.6, YC-3, 28.5, BX1-1, YC+3, 33.5, GRND, .5, .9);
  { const a = [BX1-1.6,YC,31], b = [ej+1.4,YC,47], L = hypot(...sub(b,a)), d = sub(b,a).map(v => v/L), seg = max(L/4+.8, 10);
    [2.4,1.95,1.5,1.05].forEach((r, i) => { const s = min(L-2, i*(L-seg)/3), p0 = vadd(a, vsc(d, s)); gR(p0, vadd(p0, vsc(d, min(seg, L-s))), r, i?ALU:BLU, .6, { sides: 14 }); }); }
  if (st.load > .01 || ej < EJ0-.5){
    use('body', 8); const x0 = 42.8, x1 = ej-.1;
    if (x1 > x0+.5) gB(x0, 3.4, BZ0+1.05, x1, 46.6, BZ1-1.6, GARM(st.dense), .5, { ink: 1, rank: 0, deco: () =>
      onF(FXN, () => lumps((u,v) => [x0-.05,u,v], 3.6, 46.4, BZ0+1.4, BZ1-2, 38, 7))
      + onF(FZ, () => lumps((u,v) => [u,v,BZ1-1.55], x0+.5, x1-.5, 3.8, 46.2, round((x1-x0)*.9), 31))
      + sideF(sg => lumps((u,v) => [u,sg>0?46.65:3.35,v], x0+.5, x1-.5, BZ0+1.4, BZ1-2, round((x1-x0)*1.1), 57+sg)) });
  }
  use('body', 13);
  bs(RUB, .4, .8, [[40,1.6,BZ1-.6,40.6,48.4,BZ1+.4], [40,1.6,BZ0-.4,40.6,48.4,BZ0+.6], [40,1.6,BZ0+.6,40.6,2.6,BZ1-.6], [40,47.4,BZ0+.6,40.6,48.4,BZ1-.6]]);
  buildGate(st);
}
const slideU = (() => { const d = [GU1[0]-GU0[0], GU1[1]-GU0[1]], l = hypot(...d); return [d[0]/l, d[1]/l]; })();
const packerGeo = st => { const s = 1-st.slide, th = rad(320-160*st.blade); return { Q: [lerp(GU0[0],GU1[0],s), lerp(GU0[1],GU1[1],s)], dB: [cos(th), sin(th)], th }; };
function buildGate(st){
  const { Q, dB, th } = packerGeo(st), u = slideU, nP = [-u[1], u[0]], [y0,y1,z0,z1] = [5,45,27.6,40.6];
  use('gate', 12, { shell: true });
  gPr(GATE_PROF, 'y', 1, 49, GRN, { ink: 2.6, deco: () => {
    const nU = norm([-13,0,4]), pt = (t, y) => [9+4*t+nU[0]*.05, y, 42+13*t+.02];
    return onF(FXN, () => rectX(8.95,y0,z0,y1,z1,'#1d211c',1.2) + rectX(8.93,y0,z1-2.2,y1,z1,'#2c3328',0)
        + (st.hop>.05 ? lumps((a,b) => [8.92,a,b], y0+1, y1-1, z0+.3, z0+1+4*st.hop, round(30*st.hop), 91) : '')
        + [[1.6,4.4],[45.6,48.4]].map(([ya,yb]) => [[36,40,'#e0453a'],[33,35.6,AMB],[30.6,32.6,'#f3f1e8']].map(([za,zb,c]) => rectX(8.95,ya,za,yb,zb,c,.5)).join('')).join(''))
      + onF(nU, () => seqN(10, i => dpoly([pt(.08,2+i*4.6), pt(.08,6.6+i*4.6), pt(.22,6.6+i*4.6), pt(.22,2+i*4.6)], i%2?'#f4f1ea':RFL, 0)).join(''))
      + sideF(sg => { const yy = sg>0?49.05:.95;
        return dline([[36,yy,17],[36,yy,62],[24,yy,62.5],[16,yy,54],[12.5,yy,42],[12.5,yy,24],[17,yy,17.4],[36,yy,17]], .9, GRN.d) + stripes(yy, 13, 38, 5, 2.5, 28, 29.3, x => round(x/5)%2); });
  } });
  for (const yy of [4.5, 45.5]){ gB(38.6, yy-2.2, 63.5, 41.2, yy-1, 66, GRND, .4, { ink: .8, shell: false }); gR([HINGE[0],yy-2.6,HINGE[1]], [HINGE[0],yy+2.6,HINGE[1]], .6, ALU, .4, { shell: false }); }
  for (const yy of [-.4, 50.4]){ const lo = yy < YC;
    use('body', 12, { shell: false }); gB(44, lo?yy-.6:48.8, 30, 47.5, lo?1.2:yy+.6, 33, GRND, .4, { ink: .8, shell: false });
    use('gate', 12, { shell: false }); gCyl(wAt('body',[45.6,yy,31.5]), wAt('gate',[33,yy,55]), 1.15, 13, BLU, { world: true, shell: false });
    gB(32, lo?yy-.6:49, 53.8, 34.6, lo?1:yy+.6, 56.4, GRND, .4, { ink: .8, shell: false });
  }
  use('gate', 9);
  const quad = (a, b, n, t) => [a, b, [b[0]+t*n[0],b[1]+t*n[1]], [a[0]+t*n[0],a[1]+t*n[1]]], qAt = (a, b = 0) => [Q[0]+a*u[0]+b*nP[0], Q[1]+a*u[1]+b*nP[1]];
  const G0 = [GU0[0]-2*u[0], GU0[1]-2*u[1]], G1 = [GU1[0]+19*u[0], GU1[1]+19*u[1]], Q1 = qAt(18);
  for (const [y0, y1] of [[1.6,3.6], [46.4,48.4]]) gPr(quad(G0, G1, nP, 1.6), 'y', y0, y1, CHS, { w: .5, ink: 1 });
  gPr(quad(Q, Q1, nP, 1), 'y', 3.6, 46.4, GRND, { w: .7, ink: 1.8 });
  for (const yy of [12, 38]) gPr(quad(qAt(0,1), qAt(18,1), nP, 1.4), 'y', yy-.7, yy+.7, GRN, { w: .5, ink: .9 });
  const BL = 12.5, nb = [-dB[1], dB[0]], ca = th+1.75, crank = [Q[0]+3.6*cos(ca), Q[1]+3.6*sin(ca)], q4 = qAt(4), q16 = qAt(16,2);
  gPr(quad(Q, [Q[0]+BL*dB[0], Q[1]+BL*dB[1]], nb, 1.1), 'y', 4.2, 45.8, GRN, { w: .7, ink: 1.8 });
  gR([Q[0],3.6,Q[1]], [Q[0],46.4,Q[1]], .9, ALU, .5);
  for (const yy of [6.5, 43.5]) gCyl([36.6,yy,63.2], [q4[0],yy,q4[1]], 1.2, 14, BLU);
  for (const yy of [16, 34]){ gCyl([q16[0],yy,q16[1]], [crank[0],yy,crank[1]], 1.05, 7, BLU);
    gPr([Q, crank, [crank[0]+.6,crank[1]+.6]], 'y', yy-.6, yy+.6, CHS, { w: .4, ink: .7 }); }
  if (st.hop > .02){
    use('gate', 8); const t = st.pk, tip = [Q[0]+BL*.6*dB[0], Q[1]+BL*.6*dB[1]];
    heap(t<.5 ? [lerp(17,tip[0]+2,t*2), YC, lerp(14.2,tip[1]-1,t*2)] : [lerp(tip[0]+2,41,(t-.5)*2), YC, lerp(tip[1]-1,34,(t-.5)*2)], round(16*st.hop), 5.5, 17, 1.2);
  }
}
