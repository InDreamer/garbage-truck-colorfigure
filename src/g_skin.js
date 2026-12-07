/* 涂装 & 无极调色板 */
const triM = (m, wl = .25, dk = .45) => M(mix(m,'#ffffff',wl), m, mix(m,'#000000',dk));
const triD = (m, dk = .14, dd = .55) => M(m, mix(m,'#000000',dk), mix(m,'#000000',dd));
const DEF_CABW = { ...CABW }, DEF_ORG = { ...ORG }, RFL_CUSTOM = RFL;
const SKINS = [
  ['classic','经典绿','#5fa43c'],
  ['orange','环卫橙','#ef8a2c',[],[],DEF_CABW,triM('#5a6572',.3,.45),'#d93a2e'],
  ['sky','天空蓝','#4c9be0',[],[],triM('#f1f6fa',.5,.2),triM('#f5b53c',.3,.42)],
  ['yellow','警示黄','#f3c41c',[.3,.4],[.12,.5],DEF_CABW,triM('#454b54',.3,.45)],
  ['snow','雪白','#e8ece6',[.6,.28],[.1,.38]],
  ['graphite','深空灰','#5e6773',[.22,.5],[.15,.55],triM('#d5dae0',.5,.22),DEF_ORG,'#ff5a48'],
  ['forest','墨绿','#2f6f4d',[.25,.5],[.16,.58],DEF_CABW,triM('#e9b43a',.3,.42)],
].map(([id,name,dot,tm,td,CABW=DEF_CABW,ORG=DEF_ORG,RFL=RFL_CUSTOM]) => ({ id,name,dot,GRN:tm?triM(dot,...tm):{...GRN},GRND:td?triD(dot,...td):{...GRND},CABW,ORG,RFL }));
const SKIN_DEFAULT = 'classic', PAINT = { GRN, GRND, CABW, ORG }, ZONE_KEYS = { body:['GRN','GRND'], cab:['CABW'], lift:['ORG'] };
let SKIN_ID = SKIN_DEFAULT;
const skinOf = id => SKINS.find(s => s.id === id);
const applySkin = id => { const sk = skinOf(id) || SKINS[0]; for (const k in PAINT) Object.assign(PAINT[k], sk[k]); RFL = sk.RFL; return (SKIN_ID = sk.id); };
const hexOf = c => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(typeof c === 'string' ? c.trim() : ''); return m ? '#'+(m[1].length===3?[...m[1]].map(x=>x+x).join(''):m[1]).toLowerCase() : null; };
const urlHex = c => typeof c === 'string' && /^#?[0-9a-f]{6}$/i.test(c.trim()) ? hexOf(c) : null;
const lumOf = c => { const [r,g,b] = rgbOf(c); return (.299*r + .587*g + .114*b)/255; };
const hsvHex = (h, s, v) => '#' + [5,3,1].map(n => { const k = (n+h/60)%6; return hex2((v - v*s*max(0, min(k, 4-k, 1)))*255); }).join('');
const hexHsv = c => { const [r,g,b] = rgbOf(c).map(v => v/255), v = max(r,g,b), d = v - min(r,g,b);
  return { h: ((!d?0:v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360, s: v?d/v:0, v }; };
function tuneOf(c){
  const y = lumOf(c), dark = 1 - smooth(.1,.45,y), light = smooth(.6,.95,y);
  return { m: mix(mix(c,'#ffffff',.18*(1-smooth(0,.14,y))),'#000000',.12*smooth(.86,1,y)), wl:.25+.25*dark+.35*light, dk:.45+.2*dark-.1*light, k:.14-.04*light+.2*dark, dd:.55-.15*light };
}
function zoneTones(z, hex){
  const ks = ZONE_KEYS[z], sk = SKINS.find(s => s[ks[0]].m === hex); if (sk) return ks.map(n => sk[n]);
  const t = tuneOf(hex); return [triM(t.m, t.wl, t.dk*(z==='cab'?.7:1)), triD(t.m, t.k, t.dd)].slice(0, ks.length);
}
const paintOf = id => { const sk = skinOf(id) || SKINS[0]; return { body: sk.GRN.m, cab: sk.CABW.m, lift: sk.ORG.m }; };
const paintNorm = (p, base = paintOf()) => { const o = {}; for (const z in ZONE_KEYS) o[z] = hexOf(p?.[z]) || base[z]; return o; };
const applyPaint = p => { for (const z in ZONE_KEYS) ZONE_KEYS[z].forEach((n, i) => Object.assign(PAINT[n], zoneTones(z, p[z])[i])); RFL = RFL_CUSTOM; return (SKIN_ID = 'custom'); };
function paintParams(q){ const p = paintOf(q.get('skin')); let any = false; for (const z in ZONE_KEYS){ const h = urlHex(q.get(z)); if (h){ p[z] = h; any = true; } } return any ? p : null; }
function paintStored(){
  const o = jObj('garbage-truck.paint');
  if (o){ if (o.skin === 'custom') return { skin:'custom', paint:paintNorm(o.paint) }; if (skinOf(o.skin)) return { skin:o.skin, paint:paintOf(o.skin) }; }
  try { const v = localStorage.getItem('garbage-truck.skin'); if (skinOf(v)) return { skin:v, paint:paintOf(v) }; } catch {}
  return null;
}
const paintStore = st => jSet('garbage-truck.paint', { skin: st.skin, paint: st.paint });
