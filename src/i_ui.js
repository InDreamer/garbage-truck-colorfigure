/* behaviour, working cycle, paint & bin UI */
let ui, loopOn = false;
const Z6 = () => [0,0,0,0,0,0], ejOf = L => EJ0 + L*(EJ1 - EJ0), ORDER = [1,2,3,4,5], STEP_ORDER = ['hook','lift','tip','pack','press','dump'];
const assembled = st => st.p.every(v=>v<.001) && st.tgt.every(v=>v===0) && !st.subSel && Object.values(st.pull).every(v=>v<.001);
const stopAuto = st => { st.auto = false; st.autoWait = 0; st.pending = null; };
function setTargets(st, want, stagger){
  for (const d of [1, 0]) (d ? ORDER : [...ORDER].reverse()).filter(k => (want[k]?1:0)===d && st.tgt[k]!==d).forEach((k, i) => { st.tgt[k] = d; st.dl[k] = stagger ? i*.28 : 0; });
  run();
}
const busyMsg = () => ui.flash('正在工作，等这一步做完');
function setPose(sel, want, stagger){ const st = ui.st; if (st.busy) return busyMsg(); stopAuto(st); st.sel = sel; st.subSel = 0; setTargets(st, want, stagger); }
const explodeAll = () => setPose(-1,[0,1,1,1,1,1],true), collapseAll = () => setPose(-1,Z6(),true), putBack = () => setPose(-1,Z6(),false);
const pickSystem = k => { const w = Z6(); w[k] = 1; setPose(k, w, false); };
function pickPart(k, n){ const st = ui.st; if (st.busy) return busyMsg(); if (st.sel !== k) return pickSystem(k); stopAuto(st); st.subSel = st.subSel===n?0:n; run(); }

const STEPS = {
  hook: ['挂桶', [[.9,0,(st,e)=>{ st.hook = min(.999,e); }], [.5,0,(st,e)=>{ st.hook = 1; st.clamp = e; }]]],
  lift: ['提升', [[1.1,'lift',(st,e)=>{ st.lift = e; }]]],
  tip: ['翻倒', [[1.5,'tip',(st,e,t)=>{ st.tip = e; st.lidA = sstep((t-.45)/.45); }], [1.3,0,(st,e,t)=>{ st.pour = t; st.binFull = 1-t; st.hop = max(st.hop,t); }],
    [1.3,'tip',(st,e,t)=>{ st.pour = 1; st.tip = 1-e; st.lidA = 1-sstep(t/.6); }], [.8,'lift',(st,e)=>{ st.pour = 0; st.lift = 1-e; }],
    [.4,0,(st,e,t)=>{ st.clamp = 1-t; }], [.8,0,(st,e)=>{ st.hook = min(.999,1-e); if (e>=1){ st.hook = 0; st.binFull = 1; } }]]],
  pack: ['压缩', [[.8,'blade',(st,e)=>{ st.blade = e; }], [1,'slide',(st,e)=>{ st.slide = e; }], [1.1,'blade',(st,e)=>{ st.blade = 1-e; st.pk = .5*e; }],
    [1.3,'slide',(st,e)=>{ st.slide = 1-e; st.pk = .5+.5*e; st.load = min(1,st.L0+binLoadStep(st)*e); st.ej = ejOf(st.load); if (e>=1){ st.hop = 0; st.pk = 0; st.packed = true; } }]]],
  press: ['推实', [[1.2,'eject',(st,e,t)=>{ st.ej = ejOf(st.load)-3.2*sin(PI*t); st.dense = min(1,st.d0+.35*e); if (e>=1) st.packed = false; }]]],
  dump: ['卸料', [[1.6,'gate',(st,e)=>{ st.gate = e; }], [2.6,'eject',(st,e)=>{ st.ej = lerp(st.ejS,43.4,e); st.load = st.L0*(1-e); st.pile = max(st.pile,e); }],
    [1.4,'eject',(st,e)=>{ st.load = 0; st.ej = lerp(43.4,EJ0,e); }], [1.5,'gate',(st,e)=>{ st.gate = 1-e; if (e>=1) st.dense = 0; }]]],
};
function whyNot(st, id){
  if (!Object.hasOwn(STEPS, id)) return '未知步骤';
  const { gate, hook, lift, tip, clamp, hop, packed, load } = st;
  if (gate > 0 && id !== 'dump') return '先关闭后门';
  if (id === 'hook') return hook>=1?'桶已挂好':hop>.05?'料斗有垃圾：先压缩':packed?'先推实':load>=.999?'车厢已满：先卸料':'';
  if (id === 'lift') return hook<1?'先挂桶':lift>=1?'已经提升':'';
  if (id === 'tip') return hook<1?'先挂桶、提升':lift<1?'先提升':'';
  if (id === 'pack') return load>=.999?'车厢已满：先卸料':hook>=1?'先把垃圾桶倒完放下':hop<.05?'料斗是空的':'';
  if (id === 'press') return hop>.05||!packed?'先压缩，再推实':'';
  return load<.999?`车厢未满（${round(load*100)}%）`:packed?'先推实':[hook,lift,tip,clamp].some(v=>v>.001)?'先放下垃圾桶归位':'';
}
function doStep(id, quiet){
  const st = ui.st; if (st.busy){ if (!quiet) ui.flash('正在动作，等这一步做完'); return false; }
  const w = whyNot(st, id); if (w){ ui.flash(w, 2000); return false; }
  if (!assembled(st)){ st.sel = -1; st.subSel = 0; st.pending = id; setTargets(st,Z6(),true); ui.flash('先合拢，再工作'); return false; }
  st.busy = true; st.cur = { id, i:0, t:0 }; st.L0 = st.load; st.d0 = st.dense; st.ejS = st.ej; run(); return true;
}
const nextAuto = st => st.hook>=1?(st.lift<1?'lift':'tip'):st.hop>.05?'pack':st.packed?'press':st.load>=.999?'dump':'hook';
const startAutoStep = st => { if (!doStep(nextAuto(st), true) && !st.pending) stopAuto(st); };
function toggleAuto(){ const st = ui.st; if (st.auto){ stopAuto(st); return ui.flash('做完这一步后停下'); } st.auto = true; st.autoWait = 0; if (!st.xrT) setXr(1); if (!st.busy) startAutoStep(st); }
function setXr(v){ ui.st.xrT = v; const b = $('xrb'); if (b) pressed(b, !!v); run(); }

function setSkin(id, remember){ applySkin(id); ui.st.skin = SKIN_ID; ui.st.paint = paintOf(SKIN_ID); if (remember){ paintStore(ui.st); ui.flash(`涂装：${skinOf(SKIN_ID).name}`); } ui.invalidate(); }
const binIds = st => [binStyleOf(st.binStyle), binSpec(st), binTypeOf(st.binType)];
function setBin(patch){
  const st = ui.st; if (st.hook>0||st.busy||st.cur||st.pending) return ui.flash('先把垃圾桶倒完放下，再换桶', 2000);
  const [os, ob, ot] = binIds(st), old = { binStyle:os.id, binSize:ob.id, binType:ot.id, binColor:st.binColor||null };
  Object.assign(st, patch); const [ns, nb, nt] = binIds(st);
  Object.assign(st, { binStyle:ns.id, binSize:nb.id, binType:nt.id, binFull:1, lidA:0, pour:0 }); binStore(st);
  if (ns.id!==os.id||nb.id!==ob.id||nt.id!==ot.id){ st.swapOld = old; st.swapT = 1; run(); }
  ui.flash(`垃圾桶：${binLabel(st)}`); ui.invalidate();
}
const binLabel = st => binIds(st).map(x => x.name).join(' ');
const chipGrp = (h, arr, cur, fn, sw) => [{ heading:h }, ...arr.map(x => ({ label:x.name, ...(sw?{swatch:x.dot}:{}), current:cur===x.id, onClick:()=>fn(x.id) }))];
const skinChoices = st => chipGrp('预设', SKINS, st.skin, id => setSkin(id, true), 1);
const skinDot = st => st.skin==='custom' ? st.paint.body : skinOf(st.skin).dot;
function setZone(z, hex){ const st = ui.st; if (st.skin==='custom' && st.paint[z]===hex) return; st.paint[z] = hex; st.skin = applyPaint(st.paint); ui.invalidate(); }

function colorPicker(o){
  const root = mkEl('div', { className:'skp', innerHTML:'<div class="sv"><i class="kn"></i></div><div class="hue"><i class="kn"></i></div><div class="hx"><i class="dot"></i><input maxlength="7" spellcheck="false" autocomplete="off"></div>' });
  const [sv, hue, hx] = root.children, svk = sv.firstChild, hk = hue.firstChild, [pv, inp] = hx.children;
  let zone = o.zones[0][0], c = hexHsv(o.get(zone)); const tb = {};
  if (o.zones.length > 1){
    const tabs = mkEl('div', { className:'tabs' }); root.insertBefore(tabs, sv);
    for (const [z, name] of o.zones) tb[z] = mkEl('button', { className:'skt', type:'button', innerHTML:'<i class="dot"></i>'+name, onclick:()=>{ zone=z; c=hexHsv(o.get(z)); show(true); } }, tabs);
  }
  const show = full => {
    const hex = hsvHex(c.h,c.s,c.v), pct = v => v*100+'%';
    sv.style.setProperty('--h', round(c.h)); svk.style.left = pct(c.s); svk.style.top = pct(1-c.v); hk.style.left = pct(c.h/360);
    pv.style.background = hex; if (full || document.activeElement !== inp){ inp.value = hex; inp.classList.remove('bad'); }
    for (const z in tb){ qs('.dot', tb[z]).style.background = z===zone?hex:o.get(z); pressed(tb[z], z===zone); }
  };
  const set = () => { o.set(zone, hsvHex(c.h,c.s,c.v)); show(); };
  const drag = (el, fn, kf) => {
    el.tabIndex = 0; let r = null, pid;
    const at = e => { fn(clamp01((e.clientX-r.left)/r.width), clamp01((e.clientY-r.top)/r.height)); set(); };
    onEv(el, 'pointerdown', e => { if (e.button||r) return; e.preventDefault(); inp.blur(); r = el.getBoundingClientRect(); try { el.setPointerCapture(e.pointerId); } catch {} pid = e.pointerId; at(e); });
    onEv(el, 'pointermove', e => { if (r && e.pointerId===pid) at(e); });
    onEv(el, 'pointerup pointercancel', e => { if (r && e.pointerId===pid){ r = null; o.commit(); } });
    onEv(el, 'keydown', e => { const d = ARROWS[e.key]; if (!d) return;
      e.preventDefault(); e.stopPropagation(); const k = e.shiftKey?.1:.01; fn(...kf(d[0]*k, -d[1]*k)); set(); o.commit(); });
  };
  drag(sv, (x,y)=>{ c.s=x; c.v=1-y; }, (dx,dy)=>[clamp01(c.s+dx), clamp01(1-c.v+dy)]);
  drag(hue, x=>{ c.h=x*360; }, dx=>[clamp01(c.h/360+dx), 0]);
  onEv(inp, 'input', () => { const h = hexOf(inp.value); inp.classList.toggle('bad', !h && inp.value.trim()!==''); if (h){ c = hexHsv(h); o.set(zone, h); show(); } });
  onEv(inp, 'change blur', () => { show(true); o.commit(); });
  onEv(inp, 'keydown', e => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
  root.sync = () => { c = hexHsv(o.get(zone)); show(true); }; show(true); return root;
}
function skinPanel(st){
  const root = colorPicker({ zones:[['body','箱体'],['cab','驾驶室'],['lift','上料机构']], get:z=>st.paint[z], commit:()=>paintStore(st),
    set:(z,hex)=>{ const was = st.skin; setZone(z, hex); if (was!=='custom') root.parentNode?.querySelectorAll('.chip.current').forEach(b => { b.classList.remove('current'); b.removeAttribute('aria-pressed'); }); } });
  return root;
}
const binColorNow = st => hexOf(st.binColor) || binTypeOf(st.binType).mat.m;
function setBinColor(hex, remember){ const st = ui.st; st.binColor = hex ? hexOf(hex) : null; if (remember) binStore(st); ui.invalidate(); }
function binPanel(st){
  const root = colorPicker({ zones:[['bin','']], get:()=>binColorNow(st), commit:()=>binStore(st), set:(z,hex)=>{ setBinColor(hex,false); modes(); } });
  const row = mkEl('div', { className:'tabs' }); root.insertBefore(row, root.firstChild);
  const [follow, custom] = [['跟随分类',0], ['自定义',1]].map(([t, k]) => mkEl('button', { type:'button', className:'skt', textContent:t, onclick:()=>{ setBinColor(k?binColorNow(st):null,true); root.sync(); modes(); } }, row));
  function modes(){ pressed(follow, !st.binColor); pressed(custom, !!st.binColor); }
  modes(); return root;
}
const binChoices = st => { const [sty, sp, ty] = binIds(st);
  return [...chipGrp('款式',BIN_STYLES,sty.id,id=>setBin({binStyle:id})), ...chipGrp('容量',sty.specs,sp.id,id=>setBin({binSize:id})),
    ...chipGrp('分类',BIN_TYPES,ty.id,id=>setBin({binType:id}),1), { heading:'颜色' }]; };

function advanceStep(st, dt){
  while (st.cur && dt > 1e-12){
    const cur = st.cur, segs = STEPS[cur.id][1], [d, act, fn] = segs[cur.i], rem = (1-cur.t)*d, el = min(dt, rem);
    dt -= el; cur.t = rem-el < 1e-12 ? 1 : cur.t+el/d; st.act = act || null; st.pump = act ? 1 : 0; fn(st, sstep(cur.t), cur.t);
    if (cur.t >= 1){ cur.t = 0; if (++cur.i >= segs.length){ const id = cur.id; st.cur = null; st.busy = false; st.act = null; st.pump = 0; return id; } }
  }
  return null;
}
function run(){
  if (loopOn) return; loopOn = true;
  ui.animate(dt => {
    const st = ui.st; let busy = false; st.clock += dt;
    const step = (v, to, r) => { const d = to-v; if (abs(d)<=1e-3) return to; busy = true; return v+sign(d)*min(abs(d),r); };
    for (const k of ORDER) st.dl[k]>0 ? (st.dl[k]-=dt, busy=true) : (st.p[k] = step(st.p[k], st.tgt[k], dt/.9));
    for (let n = 1; n <= 25; n++) st.pull[n] = step(st.pull[n]||0, st.subSel===n?1:0, dt/.6);
    const g = sign((st.xrT||0)-(st.xr||0)); if (g){ st.xr = clamp01(st.xr+g*dt/.7); busy = true; }
    if (st.pending && assembled(st)){ const id = st.pending; st.pending = null; if (!doStep(id,true)&&st.auto&&!st.pending) stopAuto(st); }
    if (st.cur){ busy = true; const fin = advanceStep(st, dt); if (fin&&st.auto){ if (fin==='dump') stopAuto(st); else st.autoWait = .25; } }
    else if (st.auto && !st.pending){ st.autoWait = max(0,(st.autoWait||0)-dt); if (!st.autoWait) startAutoStep(st); }
    if (!st.cur && st.pile>0 && !st.gate && !st.load){ st.pile = max(0, st.pile-dt/2.2); busy = true; }
    if (st.swapT>0){ st.swapT = max(0, st.swapT-dt/.55); busy = true; }
    return (loopOn = busy || !!st.auto || !!st.zoomMoving);
  });
}
function lookParams(st, q){
  const has = k => q.has(k), get = k => q.get(k), url = paintParams(q), kept = !url && !has('skin') ? paintStored() : null;
  if (url || kept?.skin === 'custom'){ st.paint = url || kept.paint; st.skin = applyPaint(st.paint); }
  else { st.skin = applySkin(has('skin') ? get('skin') : kept?.skin); st.paint = paintOf(st.skin); }
  const bkept = binStored() || {}, sized = has('bin') || has('binStyle'), bn = /^\d+$/.test(get('bin')||'') ? Number(get('bin')) : NaN;
  const sty = sized ? BIN_STYLES.find(s=>s.id===get('binStyle')) || binStyleForSize(bn) || binStyleOf(BIN_STYLE_DEFAULT) : binStyleOf(bkept.binStyle);
  Object.assign(st, { binStyle:sty.id, binSize:sized?(sty.sizes.includes(bn)?bn:sty.dflt):bkept.binSize||sty.dflt, binType:binTypeOf(has('binType')?get('binType'):bkept.binType).id, binColor:urlHex(get('binColor'))||bkept.binColor||null });
}

const NUM_KEYS = 'hook clamp lift tip lidA binFull hop pk slide blade load gate pile pour dense'.split(' ');
ui = mountFigure({
  fig:'08', title:'压缩式垃圾车 · 结构拆解图', size:[196,62,72], center:[86,25],
  state: { ...Object.fromEntries([...NUM_KEYS,'subSel','pump','clock','autoWait','swapT'].map(k=>[k,0])),
    p:Z6(), tgt:Z6(), dl:Z6(), E:Z6(), sel:-1, pull:{}, binFull:1, load:.6, swapOld:null, packed:false, act:null, busy:false, auto:false, cur:null },
  scene, onXr:()=>setXr(ui.st.xrT?0:1), onLbl:()=>{ ui.st.zoomMoving=true; run(); },
  onTap: d => { if (d.title) putBack(); else if (d.k) pickPart(d.k, d.n); else if (ui.st.sel > 0) putBack(); },
  buttons: [
    { label:'拆解', onClick:explodeAll }, { label:'合拢', onClick:collapseAll }, { label:'工作', onClick:toggleAuto },
    { label:'分步', choices:st=>STEP_ORDER.map((id,i)=>({ label:`${i+1} ${STEPS[id][0]}`, onClick:()=>{ stopAuto(st); doStep(id); } })) },
    { label:'涂装', swatch:skinDot, choices:skinChoices, panel:skinPanel },
    { label:'垃圾桶', swatch:st=>hexOf(st.binColor)||binTypeOf(st.binType).dot, choices:binChoices, panel:binPanel },
  ],
  stats: st => [{ label:'装载量', value:round(st.load*100)+'%' }, { label:'垃圾桶', value:binLabel(st), small:true }],
  params: (st, q) => {
    lookParams(st, q);
    if (q.has('ex')){ const v = (q.get('ex')||'').match(/[1-5]/g) || []; for (const k of ORDER) st.p[k] = st.tgt[k] = v.includes(''+k)?1:0; }
    const nq = k => q.has(k) ? Number(q.get(k)) : NaN, sel = nq('sel'), sub = nq('sub'), ok = (v, m) => Number.isInteger(v) && v >= 1 && v <= m;
    const vs = ok(sel, 5), vsub = ok(sub, 25);
    if (vs||vsub){ const k = st.sel = vs?sel:SYS_OF(sub); st.p[k] = st.tgt[k] = 1; if (vsub&&SYS_OF(sub)===k) st.pull[st.subSel = sub] = 1; }
    for (const k of NUM_KEYS){ const v = nq(k); if (Number.isFinite(v) && !(k === 'lift' && urlHex(q.get(k)))) st[k] = clamp01(v); }
    st.ej = ejOf(st.load);
    const ejv = nq('ej'); if (Number.isFinite(ejv)) st.ej = clamp(ejv, 43.4, EJ1);
    if (Object.hasOwn(ACT_MAP, q.get('act'))){ st.act = q.get('act'); st.pump = 1; }
  },
});
window.__ui = ui;
run();
