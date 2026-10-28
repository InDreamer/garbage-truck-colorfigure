
/* ================= behaviour: taking apart, picking parts, the working cycle ================= */
let ui;
const ejOf = L => EJ0 + L*(EJ1 - EJ0);
const ORDER = [1, 2, 3, 4, 5];
const assembled = st => st.p.every(v => v < .001) && st.tgt.every(v => v === 0);
function setTargets(st, want, stagger){            // want[k] 0/1; stagger: separate one after another
  const opening = ORDER.filter(k => want[k] && !st.tgt[k]), closing = ORDER.filter(k => !want[k] && st.tgt[k]);
  opening.forEach((k, i) => { st.tgt[k] = 1; st.dl[k] = stagger ? i*.28 : 0; });
  closing.reverse().forEach((k, i) => { st.tgt[k] = 0; st.dl[k] = stagger ? i*.28 : 0; });
  run();
}
function explodeAll(){ const st = ui.st; if (st.busy) return ui.flash('正在工作，等这一步做完'); st.sel = -1; st.subSel = 0; setTargets(st, [0, 1, 1, 1, 1, 1], true); }
function collapseAll(){ const st = ui.st; st.sel = -1; st.subSel = 0; setTargets(st, [0, 0, 0, 0, 0, 0], true); }
function pickSystem(k){
  const st = ui.st; if (st.busy) return ui.flash('正在工作，等这一步做完');
  st.sel = k; st.subSel = 0; const w = [0, 0, 0, 0, 0, 0]; w[k] = 1; setTargets(st, w, false);
}
function putBack(){ const st = ui.st; st.sel = -1; st.subSel = 0; setTargets(st, [0, 0, 0, 0, 0, 0], false); }
function pickPart(k, n){
  const st = ui.st;
  if (st.sel !== k) return pickSystem(k);
  st.subSel = st.subSel === n ? 0 : n; run();
}

/* ----- the working cycle: each step is a list of timed moves; act = the cylinder pair the valve is feeding ----- */
const STEPS = {
  hook: { name: '挂桶', segs: [
    { d: .9, f: (st, t) => { st.hook = Math.min(.999, sstep(t)); } },
    { d: .5, f: (st, t) => { st.hook = 1; st.clamp = sstep(t); } } ] },
  lift: { name: '提升', segs: [ { d: 1.1, act: 'lift', f: (st, t) => { st.lift = sstep(t); } } ] },
  tip: { name: '翻倒', segs: [
    { d: 1.5, act: 'tip', f: (st, t) => { st.tip = sstep(t); st.lidA = sstep((t - .45)/.45); } },
    { d: 1.3, f: (st, t) => { st.pour = t; st.binFull = 1 - t; st.hop = Math.max(st.hop, t); } },
    { d: 1.3, act: 'tip', f: (st, t) => { st.pour = 1; st.tip = 1 - sstep(t); st.lidA = 1 - sstep(t/.6); } },
    { d: .8, act: 'lift', f: (st, t) => { st.pour = 0; st.lift = 1 - sstep(t); } },
    { d: .4, f: (st, t) => { st.clamp = 1 - t; } },
    { d: .8, f: (st, t) => { st.hook = Math.min(.999, 1 - sstep(t)); if (t >= 1){ st.hook = 0; st.binFull = 1; } } } ] },
  pack: { name: '压缩', segs: [
    { d: .8, act: 'blade', f: (st, t) => { st.blade = sstep(t); } },
    { d: 1, act: 'slide', f: (st, t) => { st.slide = sstep(t); } },
    { d: 1.1, act: 'blade', f: (st, t) => { st.blade = 1 - sstep(t); st.pk = .5*sstep(t); } },
    { d: 1.3, act: 'slide', f: (st, t) => { st.slide = 1 - sstep(t); st.pk = .5 + .5*sstep(t);
        st.load = Math.min(1, st.L0 + .2*sstep(t)); st.ej = ejOf(st.load);
        if (t >= 1){ st.hop = 0; st.pk = 0; st.packed = true; } } } ] },
  press: { name: '推实', segs: [ { d: 1.2, act: 'eject', f: (st, t) => { st.ej = ejOf(st.load) - 3.2*Math.sin(Math.PI*t); st.dense = Math.min(1, st.d0 + .35*sstep(t)); if (t >= 1) st.packed = false; } } ] },
  dump: { name: '卸料', segs: [
    { d: 1.6, act: 'gate', f: (st, t) => { st.gate = sstep(t); } },
    { d: 2.6, act: 'eject', f: (st, t) => { const e = sstep(t); st.ej = lerp(st.ejS, 43.4, e); st.load = st.L0*(1 - e); st.pile = Math.max(st.pile, e); } },
    { d: 1.4, act: 'eject', f: (st, t) => { st.load = 0; st.ej = lerp(43.4, EJ0, sstep(t)); } },
    { d: 1.5, act: 'gate', f: (st, t) => { st.gate = 1 - sstep(t); if (t >= 1) st.dense = 0; } } ] },
};
const STEP_ORDER = ['hook', 'lift', 'tip', 'pack', 'press', 'dump'];
// why a step can't run yet (the hint names the step that has to come first), or '' if it can
function whyNot(st, id){
  const pct = Math.round(st.load*100);
  if (id === 'hook') return st.hook >= 1 ? '桶已挂好：下一步提升' : st.hop > .05 && st.load < 1 ? '' : st.load >= 1 ? '车厢已满：先卸料' : '';
  if (id === 'lift') return st.hook < 1 ? '先挂桶，再提升' : st.lift >= 1 ? '已经提升：下一步翻倒' : '';
  if (id === 'tip') return st.hook < 1 ? '先挂桶、提升，再翻倒' : st.lift < 1 ? '先提升，再翻倒' : '';
  if (id === 'pack') return st.hook >= 1 ? '先把垃圾桶倒完放下' : st.hop < .05 ? '料斗是空的：先挂桶、提升、翻倒' : '';
  if (id === 'press') return st.hop > .05 ? '先压缩，再推实' : !st.packed ? '先压缩，再推实' : '';
  if (id === 'dump') return st.load < .999 ? `车厢未满（${pct}%）：继续装桶、压缩` : st.packed ? '先推实，再卸料' : '';
  return '';
}
function doStep(id, quiet){
  const st = ui.st;
  if (st.busy){ if (!quiet) ui.flash('正在动作，等这一步做完'); return false; }
  const w = whyNot(st, id); if (w){ ui.flash(w, 2000); return false; }
  if (!assembled(st)){ collapseAll(); ui.flash('先合拢，再工作'); st.pending = id; return false; }
  st.busy = true; st.cur = { id, i: 0, t: 0 }; st.L0 = st.load; st.d0 = st.dense; st.ejS = st.ej;
  run(); return true;
}
function nextAuto(st){
  if (st.load >= .999) return st.packed ? 'press' : 'dump';
  if (st.hook < 1 && st.hop < .05) return 'hook';
  if (st.hook >= 1 && st.lift < 1) return 'lift';
  if (st.lift >= 1) return 'tip';
  if (st.hop > .05) return 'pack';
  if (st.packed) return 'press';
  return 'hook';
}
function toggleAuto(){
  const st = ui.st;
  if (st.auto){ st.auto = false; return ui.flash('做完这一步后停下'); }
  st.auto = true; st.autoN = 0;
  if (!st.xrT) setXr(1);
  if (!st.busy) doStep(nextAuto(st), true);
}
function setXr(v){ const st = ui.st; st.xrT = v; const b = document.getElementById('xrb'); if (b) b.setAttribute('aria-pressed', !!v); run(); }

/* ----- one clock for everything that moves ----- */
let loopOn = false;
function run(){
  if (loopOn) return; loopOn = true;
  ui.animate(dt => { const st = ui.st; let busy = false;
    st.clock += dt;
    for (const k of ORDER){
      if (st.dl[k] > 0){ st.dl[k] -= dt; busy = true; continue; }
      const d = st.tgt[k] - st.p[k]; if (Math.abs(d) < 1e-3){ st.p[k] = st.tgt[k]; continue; }
      st.p[k] += Math.sign(d)*Math.min(Math.abs(d), dt/.9); busy = true; }
    for (let n = 1; n <= 25; n++){ const want = st.subSel === n ? 1 : 0, cur = st.pull[n] || 0;
      if (Math.abs(want - cur) > 1e-3){ st.pull[n] = cur + Math.sign(want - cur)*Math.min(Math.abs(want - cur), dt/.6); busy = true; } else st.pull[n] = want; }
    const g = Math.sign((st.xrT || 0) - (st.xr || 0)); if (g){ st.xr = clamp01(st.xr + g*dt/.7); busy = true; }
    if (st.pending && assembled(st)){ const id = st.pending; st.pending = null; doStep(id, true); }
    if (st.cur){ busy = true;
      const S = STEPS[st.cur.id], seg = S.segs[st.cur.i];
      st.cur.t += dt/seg.d; const t = Math.min(1, st.cur.t);
      st.act = seg.act || null; st.pump = seg.act ? 1 : 0;
      seg.f(st, t);
      if (t >= 1){ st.cur.i++; st.cur.t = 0;
        if (st.cur.i >= S.segs.length){ st.cur = null; st.busy = false; st.act = null; st.pump = 0;
          if (st.auto){ if (S === STEPS.dump) st.auto = false; else { const nx = nextAuto(st); setTimeout(() => { if (st.auto && !st.busy) doStep(nx, true); }, 250); } }
        } } }
    if (!st.cur && st.pile > 0 && st.gate === 0 && st.load === 0){ st.pile = Math.max(0, st.pile - dt/2.2); busy = true; }
    if (st.zoomMoving) busy = true;
    if (!busy && !st.auto) loopOn = false;
    return busy || !!st.auto; });
}

ui = mountFigure({
  fig: '08', turn: 'full', title: '压缩式垃圾车 · 结构拆解图', credit: false,
  size: [196, 62, 72], center: [86, 25], palette: 'mint',
  state: { p: [0,0,0,0,0,0], tgt: [0,0,0,0,0,0], dl: [0,0,0,0,0,0], E: [0,0,0,0,0,0], sel: -1, subSel: 0, pull: {},
    hook: 0, clamp: 0, lift: 0, tip: 0, lidA: 0, binFull: 1, pour: 0, hop: 0, pk: 0, slide: 0, blade: 0,
    load: .6, ej: ejOf(.6), dense: 0, packed: false, gate: 0, pile: 0, pump: 0, act: null, clock: 0, busy: false, auto: false, cur: null },
  scene,
  buttons: [
    { label: '拆解', onClick: () => explodeAll() },
    { label: '合拢', onClick: () => collapseAll() },
    { label: '工作', onClick: () => toggleAuto() },
    { label: '分步', choices: st => STEP_ORDER.map((id, i) => ({ label: `${i + 1} ${STEPS[id].name}`, onClick: () => { st.auto = false; doStep(id); } })) },
  ],
  stats: st => [{ label: '装载量', value: Math.round(st.load*100) + '%' }],
  params: (st, q) => {
    if (q.has('ex')){ const v = q.get('ex').split('').map(Number); for (const k of ORDER) st.p[k] = st.tgt[k] = v.includes(k) ? 1 : 0; }
    if (q.has('sel')){ st.sel = +q.get('sel'); st.p[st.sel] = st.tgt[st.sel] = 1; }
    if (q.has('sub')){ st.subSel = +q.get('sub'); st.pull[st.subSel] = 1; }
    for (const k of ['hook', 'clamp', 'lift', 'tip', 'lidA', 'hop', 'pk', 'slide', 'blade', 'load', 'gate', 'pile', 'pour', 'dense']) if (q.has(k)) st[k] = +q.get(k);
    if (q.has('load') || q.has('ej')) st.ej = q.has('ej') ? +q.get('ej') : ejOf(st.load);
    if (q.has('act')){ st.act = q.get('act'); st.pump = 1; }
  },
});
xrMount(() => ui, () => '');
(() => {
  // the switches in Chinese; see-through also wakes the clock (it animates through run())
  const xb = document.getElementById('xrb'), lb = document.getElementById('lblb');
  if (xb){ xb.textContent = '透视'; xb.onclick = () => setXr(ui.st.xrT ? 0 : 1); }
  if (lb){ lb.textContent = '标签'; const o = lb.onclick; lb.onclick = () => { o(); ui.st.zoomMoving = true; run(); }; }
  // the page's own controls in Chinese; the palette swatches do nothing for this figure, so they go
  const lw = document.querySelector('label[for=wb]'); if (lw) lw.textContent = '手绘抖动';
  const pr = document.getElementById('pals'); if (pr) pr.closest('.ctl').style.display = 'none';
  const vr = document.getElementById('vreset'), vs = document.getElementById('vspin');
  if (vr){ vr.textContent = '正面视角'; vr.closest('.ctl').querySelector('label').textContent = '视角'; }
  if (vs) vs.textContent = '自动旋转';
  // tap a part (a press that does not become a drag): separate its system / pull the part / put it back
  const svg = document.getElementById('fig'), css = document.createElement('style'); let dn = null;
  css.textContent = '#fig [data-ps]{cursor:pointer} .tg2{pointer-events:none} #fig .tag{pointer-events:none}';
  document.head.appendChild(css);
  svg.addEventListener('pointerdown', e => { if (e.button) return; const g = e.target.closest('[data-ps]'), t = e.target.closest('[data-title]');
    dn = { x: e.clientX, y: e.clientY, k: g ? +g.dataset.ps : 0, n: g ? +g.dataset.pn : 0, title: t ? +t.dataset.title : 0 }; }, true);
  svg.addEventListener('pointerup', e => { if (!dn) return; const d = dn; dn = null; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
    if (d.title) putBack(); else if (d.k) pickPart(d.k, d.n); else if (ui.st.sel > 0) putBack();
    ui.render(); });
  svg.addEventListener('pointercancel', () => { dn = null; });
  window.__ui = ui;
})();
run();
