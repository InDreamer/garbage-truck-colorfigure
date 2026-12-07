/* 1 驾驶室与底盘 */
function wheel(x, yc, sgn, rimOut){
  const tw = 2.7, z = WR; use('ch', 7, { pull: [0, 12*sgn, 0], wheel: true });
  gR([x, yc-tw, z], [x, yc+tw, z], WR, TYRE, 1, { sides: 26, sh: tone, deco: () => {
    let s = '';
    for (let i = 0; i < 30; i++){
      const a = i/15*PI;
      s += onF([cos(a), 0, sin(a)], () => {
        const r = WR + .02, P1 = (dy, da) => [x+r*cos(a+da), yc+dy, z+r*sin(a+da)];
        return dline([P1(-tw+.3, 0), P1(-.2, .07), P1(tw-.3, 0)], .55, '#111');
      });
    }
    s += sideF(sg => { const yy = yc + sg*(tw+.02);
      return ellY(yy, x, z, WR*.86, 26, mix(TYRE.m, '#000', .1), .4) + (sg !== sgn || !rimOut ? ellY(yy, x, z, 6.2, 22, '#26272a', .5) : ''); });
    return s;
  } });
  if (!rimOut) return;
  const yo = yc + sgn*tw, yr = d => [x, yo+sgn*d, z], ring8 = (yy, rad, r, col, w, n) => onF([0, sgn, 0], () =>
    seqN(8, i => ellY(yy, x+rad*cos(i/4*PI), z+rad*sin(i/4*PI), r, n, col, w)).join(''));
  gRods([[yr(.02), yr(.5), 6.4, RIM, .8, { sides: 22, deco: () => ring8(yo+sgn*.52, 4.3, .9, '#5d6264', .3, 8) }],
    [yr(.5), yr(1.6), 2.6, RIM, .7, { r1: 2.1, sides: 14, deco: () => ring8(yo+sgn*.55, 3.3, .38, '#3b3f42', 0, 6) }]]);
}
const leafPack = (x0, x1, y0, y1, zb, n, up) => { for (let i = 0; i < n; i++){ const sh = (x1-x0)*i*.13, z0 = up ? zb+i*.9 : zb-(i+1)*.9; gB(x0+sh, y0, z0, x1-sh, y1, z0+.85, CHS, .5, .8); } };
const RAIL_CUTS = [24, 50, 75.5, 104, 138, 160.5, 167, 172];
function buildChassis(){
  use('ch', 6);
  for (const [yo, sg] of [[RAIL_Y[0], 1], [RAIL_Y[1], -1]]){
    const yi = yo+sg*.6, [ya, yb] = ord2(yo, yi), [fa, fb] = ord2(yi, yo+sg*1.6);
    for (let i = 0; i < RAIL_CUTS.length - 1; i++){ const x0 = RAIL_CUTS[i], x1 = RAIL_CUTS[i+1];
      gB(x0, ya, RZ0, x1, yb, RZ1, CHS, .7, 1.6); bs(CHS, .5, .9, [[x0,fa,RZ1-.5,x1,fb,RZ1], [x0,fa,RZ0,x1,fb,RZ0+.5]]); }
  }
  bs(CHS, .6, 1, [27,50,75.5,104,138,167].map(xc => [xc-1, 17, 17.5, xc+1, 33, 20.5]));
  bs(RUB, .5, .8, [143,168].flatMap(xc => [17.2,31.4].map(y => [xc-1.3, y, RZ1, xc+1.3, y+1.4, 27])));
  gB(171.6, 1, 12, 175.6, 49, 20, CHS, .8, dc(2, FX, () =>
    [5,45].map(yy => ellX(175.65, yy, 16, 1.6, 1.3, 12, '#f6efc8', .5)).join('') + rectX(175.65, 19.2, 13.2, 30.8, 17.6, '#f2c230', .6)
    + (GL_REC ? (_GL_CUR.plate = { p: wpt([175.7,25,14.6]), u: CX.N([0,-1,0]), v: CX.N([0,0,-1]), n: CX.N(FX) }, '') : `<text transform="${txM(P(...wpt([175.7,25,14.6])), Dv(...CX.N([0,-1,0])), Dv(...CX.N([0,0,-1])))}" font-size="2.6" fill="${INK}" text-anchor="middle" font-family="${CJKF}" font-weight="800">粤B·D8246</text>`)));

  use('ch', 5); gB(AX_F-1, 8.5, 8.6, AX_F+1, 41.5, 10.8, CHS, .7, 1.4);
  gRods([...[8.6,41.4].map(y => [[AX_F,y,7.6],[AX_F,y,13.2],1.1,CHS,.6]), [[AX_F-3,9.5,9],[AX_F-3,40.5,9],.45,CHS,.5],
    ...[4.5,45.5].map(yy => [[AX_F, yy+(yy<YC?2.9:-2.9), WR], [AX_F, yy<YC?8.6:41.4, WR], 1.3, CHS, .5])]);
  for (const [y0, y1] of [[16.6, 19], [31, 33.4]]){
    leafPack(140, 160, y0, y1, 14.9, 4, false); leafPack(63, 88, y0, y1, 12.1, 3, true);
    bs(CHS, .5, .8, [140.5,159.5].map(xh => [xh-.7, y0, 14.9, xh+.7, y1, RZ0]));
    bs(ALU, .4, .6, [148.6,151.4].map(xu => [xu-.3, y0-.2, 10.8, xu+.3, y1+.2, 14.3]));
    gB(73.5, y0-.4, 14.8, 77.5, y1+.4, RZ0, CHS, .6, 1); gR([75.5, y0-.8, 15.2], [75.5, y1+.8, 15.2], .9, ALU, .5);
  }
  for (const ax of AX_R) gRods([[[ax,7.5,WR],[ax,42.5,WR],1.5,CHS,.7,{sides:12}], [[ax-3.4,YC,11],[ax+2.4,YC,11],4.3,CHS,.8,{sides:18,r1:3.6}],
    [[ax+2.4,YC,11.3],[ax+5,YC,11.6],1.9,CHS,.6,{r1:1.5}], ...[9.6,40.4].map(yy => [[ax,yy-1.6,WR],[ax,yy+1.6,WR],4.2,ENG,.6,{sides:16}])]);
  for (const yy of [4.5, 45.5]) wheel(AX_F, yy, side(yy), true);
  for (const ax of AX_R) for (const sg of [-1, 1]){ wheel(ax, YC+sg*21.8, sg, true); wheel(ax, YC+sg*15.8, sg, false); }

  use('ch', 2); const exh = matOf('#9a6a48');
  bs(ENG, .6, 1, [[142,20,13.4,154,30,16.5], [140.5,19.5,28.5,155.5,30.5,31]]);
  bs(RUB, .4, .6, [[144,18,20,147,19,RZ1+.4], [144,31,20,147,32,RZ1+.4]]);
  gBoxes([[140,19,16.5,156,31,28.5,ENG,.7,dc(1.8,FY,() => rep(142,155,2.6,x => dline([[x,31.02,18],[x,31.02,27]], .4, '#24262a')))],
    [141,20.5,31,155,29.5,32.8,ALU,.6,dc(1,FZ,() => rep(143,154,2.2,x => dpoly(on(PZ(32.82), ellUV(x,25,.5,.5,8)), '#7b8487', 0)))],
    [142,30.6,25,154,32,28,ALU,.5,.9], [142,18,24,154,19,27,exh,.5,.9],
    [158,18.5,15,160.4,31.5,34,ENG,.7,dc(1.4,FX,() => rep(16,33.5,1.1,z => dline([[160.42,19,z],[160.42,31,z]], .3, '#202226')))]]);
  gRods([[[139,13.6,27],[139,18.2,27],2.2,exh,.6], [[154.5,33.2,26],[151,33.2,26],1.6,ALU,.5], [[146,32.4,22.2],[146,32.4,24.8],1.1,matOf('#e2c33a'),.5],
    [[156.4,YC,23],[157.3,YC,23],6.2,ENG,.6,{sides:20, deco: () => [-1,1].map(sg => onF([sg,0,0], () => seqN(6, i => { const a = i/3*PI, pt = (r, da) => [sg>0?157.32:156.38, YC+r*cos(a+da), 23+r*sin(a+da)]; return dline([pt(1.2,0), pt(5.6,.35)], .7, '#8c9396'); }).join(''))).join('')}],
    [[138,15,25],[134,11,18.6],.8,exh,.5], [[137.5,9,15],[123.5,9,15],3.6,ALU,.8,{sides:16}], [[123.5,9,14],[121.5,4,12.5],.8,ALU,.5]]);

  use('ch', 3);
  gRods([[[140,YC,22],[136,YC,20.5],7,ENG,.8,{r1:5.2,sides:18}], [[124,YC,19],[121.5,YC,18.5],2,ENG,.5]]);
  gBoxes([[124,20,15.5,136,30,25,ENG,.7,1.6], [129,23,25,133,27,28,ENG,.5,.8], [124,30,15.5,129,31.6,20,ALU,.5,.9]]);

  use('ch', 4);
  const sh1 = [121.4,YC,18.4], cb = [104,YC,16.6], d1 = [AX_R[1]+5,YC,11.6], d1r = [AX_R[1]-3.4,YC,11], d2 = [AX_R[0]+5,YC,11.6];
  rs(ALU, .6, { sides: 12 }, [[sh1,cb,.95], [cb,d1,.95], [d1r,d2,.85]]);
  bs(CHS, .4, .7, [sh1,d1,d2,d1r].map(p => [p[0]-.7, p[1]-1.3, p[2]-1.3, p[0]+.7, p[1]+1.3, p[2]+1.3]));
  gBoxes([[102.8,22.5,15.4,105.2,27.5,17.8,RUB,.4,.8], [103.4,22.5,17.8,104.6,27.5,17.51,CHS]]);

  use('ch', 6);
  gPr(rrUV(5, 9.5, 15.5, 20, 2.6, 4), 'x', 101, 121, ALU, { ink: 1.8, deco: () =>
    (GL_REC || fvis([0,-1,0]) || fvis(FZ) ? [105,117].map(xx => dline([[xx,5.05,12],[xx,5.05,17.5],[xx,7.6,20.05],[xx,15.4,20.05]], .9, '#4a4f52')).join('') : '')
    + onF(FZ, () => dpoly(on(PZ(20.06), ellUV(111,10,1.2,1.2,10)), '#3b3f42', .4)) });
  bs(CHS, .4, .8, [105,117].map(xx => [xx-.8, 15.5, 15, xx+.8, RAIL_Y[0], 20.5]));
  gB(124, 34.4, 12, 135, 43, 19.5, CHS, .7, dc(1.6, FY, () => rectY(43.05, 126, 13.5, 133, 18, '#55595e', .5)));
  bs(CHS, .4, .7, [126,133].map(xx => [xx-.6, RAIL_Y[1], 17, xx+.6, 34.4, 19.5]));
  for (const yy of [4.5, 45.5]){
    const y0 = yy-3.4, y1 = yy+3.4, fa = (a, r) => [AX_F+r*cos(a), WR+r*sin(a)];
    for (let i = 0; i < 6; i++){ const a0 = rad(15+i*25), a1 = rad(40+i*25);
      gPr([fa(a0,11.7), fa(a0,12.3), fa(a1,12.3), fa(a1,11.7)], 'y', y0, y1, CHS, { w: .5, ink: .9 }); }
    gB(AX_F-.8, yy<YC?y1:RAIL_Y[1], 19.5, AX_F+.8, yy<YC?RAIL_Y[0]:y0, 21, CHS, .4, .7);
  }
}
