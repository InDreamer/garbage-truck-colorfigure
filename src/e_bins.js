/* 垃圾桶规格 */
const GBIN = M('#53c25e','#39a246','#1d6a29');
const BIN_TYPES = [['kitchen','厨余垃圾',GBIN], ['other','其他垃圾',M('#707780','#4c525b','#2a2d33')], ['recycle','可回收物',M('#5d93e8','#3f72c9','#223f86')], ['hazard','有害垃圾',M('#ef6a58','#cf4535','#80241a')]].map(([id, name, mat]) => ({ id, name, mat, dot: mat.m }));
const BIN_TYPE_DEFAULT = 'kitchen', BIN_STYLE_DEFAULT = 'wheelie', BIN_SIZE_DEFAULT = 240, BIN_COMB_Z = 20.6;
const q6o = v => typeof v === 'number' ? round(v*1e6)/1e6 : Array.isArray(v) ? v.map(q6o) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, q6o(x)])) : v;
function mkBox(style, L, [bx0,bx1,bhy,tx0,tx1,thy,zt,fo,lipHW], ws, extra = {}){
  const zb = 1.2, { onLid, lipIn = .2, lipZ = onLid ? zt+1 : BIN_COMB_Z } = extra, cx1 = tx1+fo, hy = thy+.4, mw = thy-.4;
  return q6o({ kind:'box', id:L, L, name:L+'L', style, bx0, bx1, bhy, tx0, tx1, thy, zt, fo, lipHW, ...extra, zb, lipZ, dz:BIN_COMB_Z-lipZ, w:2*thy,
    collar: { x0:tx0-.4, x1:cx1, hy, z0:zt, z1:zt+1 }, lid: { x0:tx0-.6, x1:cx1+.1, hy, hinge:[tx0-.4,zt+1], z0:zt+1, z1:zt+1.8 },
    lip: { x0:onLid ? tx1 : tx1-lipIn, x1:3.8, hy:lipHW, z0:lipZ, z1:lipZ+1 },
    mouth: { x0:tx0+.4, x1:tx1-.3, hy:mw, z:zt+1.02, lx0:tx0+1, lx1:tx1-.8, lhy:thy-1, lz:zt+1.05, area:(tx1-tx0-.7)*mw*2 },
    handle: { x:tx0-1.2, hy:thy-1.6, z:zt-.6 }, pourX: tx1-4.4*(tx1-tx0)/13, pourSpread: 8*thy/5.6, pourZ: zt+.4,
    wheelList: ws.map(([x, r, o = {}]) => ({ x, r, ...o, z:r, y0:bhy+.4, y1:bhy+(o.w||1.8) })) });
}
function mkDrum(style, L, R, zt, lipHW){
  const n = 16, ap = R*cos(PI/n), fx = 1.4, cx = fx-ap, lipZ = zt+.8;
  return q6o({ kind:'drum', id:L, L, name:L+'L', style, R, zt, lipHW, n, ap, fx, cx, lipZ, dz:BIN_COMB_Z-lipZ, w:2*(R+.5), hoops:[zt*.3,zt*.58],
    lid: { r:R-.15, z0:zt, z1:zt+.8, hinge:[cx-(R-.15)*cos(PI/n)-.1,zt+.8], knob:zt+1.9 },
    lip: { x0:fx-.1, x1:3.8, hy:lipHW, z0:lipZ, z1:lipZ+1 }, plate: { x0:fx+.3, x1:fx+1.1, hy:2.2, z0:zt-4.4, z1:lipZ },
    mouth: { x0:cx-.7*R, x1:cx+.7*R, hy:.7*R, z:zt+.03, lx0:cx-.6*R, lx1:cx+.6*R, lhy:.6*R, lz:zt+.05, area:PI*(R-.6)**2 },
    pourX: cx+.4*R, pourSpread: 1.3*R, pourZ: zt+.4, wheelList: [] });
}
const AX = { axle: true }, W120 = [-7.6,1.8,4.2,-8.4,2.4,4.8,16.8,.5,3.8], W240 = [-9.6,1.8,5,-10.6,2.4,5.6,19.6,.5,4.5];
const BIN_STYLES = [
  ['wheelie','两轮翻盖桶',240,{},[[120,W120,[[-7.8,2.2,AX]],{onLid:true}], [240,W240,[[-9.8,2.6,AX]],{onLid:true}], [360,[-12,1,5.6,-13,1.4,6.2,20.2,.1,5],[[-12.2,2.8,AX]]]]],
  ['cart4','四轮大桶',660,{lidKind:'flaps',side:true,noHandle:true},[[660,[-11.6,1,9.4,-12.6,1.4,10,23,.1,5.8],[[-9.6,3.2,AX],[-.6,1.8,{w:1.8,fork:true}]]], [1100,[-17.4,1,9.8,-18.8,1.4,10.5,26.6,.1,6.2],[[-15.4,3.4,AX],[-.8,2,{w:1.9,fork:true}]]]]],
  ['drum','圆形铁桶',200,{},[[100,4.6,14.2,3.6],[200,5.8,17.6,4.2]]],
  ['dome','圆顶投放桶',240,{lipIn:.8,lidKind:'dome'},[[120,[-7.6,.8,4.2,-8.4,1.2,4.8,14,.3,3.8],[[-7.4,2.2,AX]],{lipZ:17.2,rr:1.8,dome:{sk:3.4,dh:4.6,r:1.8}}], [240,[-9.6,.8,5,-10.6,1.2,5.6,15.6,.3,4.5],[[-9.4,2.6,AX]],{lipZ:20.6,rr:2.2,dome:{sk:3.6,dh:5.2,r:2.2}}]]],
  ['pedal','脚踏桶',240,{onLid:true,noHandle:true,pedal:true},[[120,W120,[[-7,2.2,AX]],{rr:1.8}], [240,W240,[[-9,2.6,AX]],{rr:2.2}]]],
].map(([id, name, dflt, def, rows]) => { const specs = rows.map(a => id === 'drum' ? mkDrum(id, ...a) : mkBox(id, a[0], a[1], a[2], { ...def, ...a[3] })); return { id, name, dflt, specs, sizes: specs.map(b => b.id) }; });
const byId = (a, id) => a.find(x => x.id === id) || a[0], binStyleOf = id => byId(BIN_STYLES, id), binTypeOf = id => byId(BIN_TYPES, id);
const binSizeFor = (styleId, v) => { const s = binStyleOf(styleId), L = Number(v); return v == null || v === '' || !Number.isFinite(L) ? s.dflt : s.sizes.reduce((a, b) => { const d = abs(b-L)-abs(a-L); return d < 0 || (!d && b > a) ? b : a; }); };
const binStyleForSize = v => BIN_STYLES.find(s => s.sizes.includes(Number(v)));
const binSpec = st => { const s = binStyleOf(st?.binStyle); return s.specs.find(b => b.id === binSizeFor(s.id, st?.binSize)); };
const binTones = hex => { const t = tuneOf(hex); return triM(t.m, t.wl, t.dk); };
const binMat = st => { const c = hexOf(st?.binColor); return c ? binTones(c) : binTypeOf(st?.binType).mat; };
const BIN_STORE = 'garbage-truck.bin', binLoadStep = st => .2*binSpec(st).L/240, BIN_MOUTH0 = BIN_STYLES[0].specs[1].mouth.area;
function binStored(){
  const o = jObj(BIN_STORE); if (!o) return null;
  const sty = BIN_STYLES.find(s => s.id === o.binStyle), ty = BIN_TYPES.find(t => t.id === o.binType);
  return { binStyle: sty?.id, binSize: sty?.sizes.includes(o.binSize) ? o.binSize : undefined, binType: ty?.id, binColor: hexOf(o.binColor) };
}
const binStore = st => jSet(BIN_STORE, { binStyle: st.binStyle, binSize: st.binSize, binType: st.binType, binColor: hexOf(st.binColor) });
