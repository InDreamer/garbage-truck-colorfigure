
/* ================= 3 上料机构: mount plates + pivot shaft, tipping arms, carriage with comb and clamp, cylinders, bin ================= */
const GBIN = { l:'#53c25e', m:'#39a246', d:'#1d6a29' };
// build with an extra local transform in front of the current frame (a lid on its hinge)
function withXf(xf, nf, fn){ const T0 = CX.T, N0 = CX.N; CX.T = p => T0(xf(p)); CX.N = n => N0(nf(n)); fn(); CX.T = T0; CX.N = N0; }
function useWorld(n){ use('ch', n); CX.T = p => p; CX.N = q => q; CX.off = [0, 0, 0]; }
function buildLifter(st){
  /* 连接架: two plates bolted under the sill, the pivot shaft through them */
  use('lift', 17);
  const plate = [[4, 30], [7.5, 30], [10, 20], [6, 16]];
  for (const [y0, y1] of [[11.4, 12.6], [37.4, 38.6]]) gPr(plate, 'y', y0, y1, ORG, { w: .6, ink: 1.4 });
  gR([7, 12.6, 18.5], [7, 37.4, 18.5], .9, ORG, .6);
  gR([PIV[0], 9.6, PIV[1]], [PIV[0], 40.4, PIV[1]], .85, ALU, .6);
  /* 翻斗装置: two arms on the shaft, foot beam, cranks for the tip cylinders */
  use('arm', 15);
  for (const [y0, y1] of [[14, 15.4], [34.6, 36]]) gB(4, y0, 6, 5.6, y1, 29.4, ORG, .7, { ink: 1.6 });
  gB(4, 15.4, 6, 5.6, 34.6, 7.6, ORG, .6, { ink: 1.2 });
  for (const [y0, y1] of [[10, 11.2], [38.8, 40]]) gPr([[6.3, 28.6], [4.8, 29.3], [1.9, 24.6], [3.3, 23.6]], 'y', y0, y1, ORG, { w: .5, ink: 1 });
  /* 挂桶提升装置: carriage on shoes round the arms, comb teeth, clamp bar on two posts */
  use('carr', 14);
  gB(2.6, 13.4, 14, 4, 36.6, 19.6, ORG, .7, { ink: 1.6, deco: () => onF([-1,0,0], () => dline([[2.55, 14, 16.8], [2.55, 36, 16.8]], .6, ORG.d)) });
  for (const [y0, y1] of [[12.6, 14], [36, 37.4]]) gB(3.2, y0, 14.4, 6, y1, 19.2, ORG, .5, { ink: 1 });
  for (const y of [19.5, 23, 27, 30.5]) gB(2.6, y - .6, 19.6, 3.6, y + .6, 20.6, ORG, .4, { ink: .8 });
  const cz = 21.8 + 2.6*(1 - st.clamp);
  for (const y of [18.6, 31.4]) gR([3.1, y, 19.6], [3.1, y, cz + .4], .3, ALU, .4);
  gB(1.7, 18.2, cz, 3.9, 31.8, cz + .8, ORG, .5, { ink: 1 });
  /* 液压油缸: lift cylinders (arm foot -> carriage), tip cylinders (mount plate -> crank) */
  use('arm', 16);
  for (const y of [17, 33]) gCyl(wAt('arm', [4.8, y, 7.6]), wAt('carr', [4.8, y, 14]), .85, 6.4, BLU, { world: true });
  for (const y of [10.6, 39.4]) gCyl(wAt('lift', [7.2, y, 16.6]), wAt('arm', [2.6, y, 24.1]), 1.05, 9, BLU, { world: true });
  /* the green 240 L bin: tapered body, rim, lip, lid on its back hinge, two wheels on an axle, handle */
  use('bin', 14);
  const bot = [[-9.6, 20, 1.2], [1.8, 20, 1.2], [1.8, 30, 1.2], [-9.6, 30, 1.2]], top = [[-10.6, 19.4, 19.6], [2.4, 19.4, 19.6], [2.4, 30.6, 19.6], [-10.6, 30.6, 19.6]];
  { const A = bot.map(wpt), Bt = top.map(wpt);
    push(solid(A, Bt, GBIN, .8) + onF([1,0,0], () => dline([[2.15, 21, 6], [2.15, 29, 6]], .6, GBIN.d)) + hullInk([...A, ...Bt], 2), [...A, ...Bt]); }
  gB(-11, 19, 19.6, 2.9, 31, 20.6, GBIN, .6, { ink: 1.3, deco: () => onF([0,0,1], () => st.lidA > .05
    ? dpoly([[-10.2, 19.8, 20.62], [2.1, 19.8, 20.62], [2.1, 30.2, 20.62], [-10.2, 30.2, 20.62]], '#1f2a1c', .5) + (st.binFull > .1 ? lumps((u, v) => [u, v, 20.65], -9.6, 1.6, 20.4, 29.6, Math.round(26*st.binFull), 211) : '')
    : '') });
  gB(2.4, 20.5, 20.6, 3.8, 29.5, 21.6, GBIN, .4, { ink: .9 });
  const la = st.lidA*115*Math.PI/180;
  withXf(p => rotXZ(p, [-11, 20.6], la), n => rotN(n, la), () => gB(-11.2, 19, 20.6, 3, 31, 21.4, GBIN, .6, { ink: 1.3 }));
  for (const [y0, y1] of [[18.2, 19.6], [30.4, 31.8]]) gR([-9.8, y0, 2.6], [-9.8, y1, 2.6], 2.6, TYRE, .6, { sides: 16 });
  gR([-9.8, 19.6, 2.6], [-9.8, 30.4, 2.6], .35, ALU, .4);
  gR([-11.8, 21, 19], [-11.8, 29, 19], .45, GBIN, .4);
  /* refuse falling from the bin's mouth into the hopper while it is upside down */
  if (st.pour > 0 && st.pour < 1){
    const M = FT.bin([-2, YC, 20]), H = FT.gate([15, YC, 22]);
    useWorld(8);
    for (let i = 0; i < 9; i++){ const t = (st.clock*1.8 + i/9) % 1, k = Math.min(1, st.pour*3)*(1 - Math.max(0, st.pour - .8)*5);
      if (k <= 0) continue;
      const p = [lerp(M[0], H[0], t), M[1] + (rnd(i + 5) - .5)*8, lerp(M[2], H[2], t) - 6*t*(1 - t)*0 - 2*t*t], h = .8 + .8*rnd(i);
      gB(p[0] - h, p[1] - h, p[2] - h, p[0] + h, p[1] + h, p[2] + h, matOf(GAR[i % GAR.length]), .3, { ink: .5 }); }
  }
}
