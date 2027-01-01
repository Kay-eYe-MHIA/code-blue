// Investigation results for the HO assessment, shown as raw material to interpret:
// a drawn 12-lead ECG, laboratory report sheets without flags, and schematic radiographs.
// All are illustrations generated in the page, not real patient recordings or films.
'use strict';

/* ---------- ECG ---------- */
const eG = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
const eStep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// amplitudes in mV: p, q, r, s, st (ST shift), t
const ECG_BASE = {
  I: { p: .08, r: .55, s: .08, t: .18 }, II: { p: .14, q: .04, r: .95, s: .1, t: .28 }, III: { p: .06, q: .05, r: .45, s: .08, t: .12 },
  aVR: { p: -.1, q: .75, r: .08, t: -.22 }, aVL: { p: .04, r: .3, s: .12, t: .1 }, aVF: { p: .1, q: .04, r: .7, s: .08, t: .2 },
  V1: { p: .05, r: .18, s: .95, t: .08 }, V2: { p: .06, r: .38, s: 1.35, t: .38 }, V3: { p: .07, r: .8, s: 1.0, t: .42 },
  V4: { p: .08, q: .04, r: 1.4, s: .5, t: .4 }, V5: { p: .08, q: .05, r: 1.25, s: .2, t: .32 }, V6: { p: .08, q: .05, r: .95, s: .08, t: .25 },
  V4R: { p: .04, r: .16, s: .3, t: .06 }, V7: { p: .05, q: .03, r: .5, s: .05, t: .14 }, V8: { p: .05, q: .03, r: .4, s: .05, t: .12 }, V9: { p: .04, q: .03, r: .32, s: .04, t: .1 },
};
const ECG_SETS = {
  inferior: { hr: 52, title: '12-lead ECG', rows: [['I', 'aVR', 'V1', 'V4'], ['II', 'aVL', 'V2', 'V5'], ['III', 'aVF', 'V3', 'V6'], ['II']],
    mod: { II: { st: .3, t: .42 }, III: { st: .36, t: .4, q: .12 }, aVF: { st: .32, t: .4, q: .08 }, I: { st: -.14, t: -.08 }, aVL: { st: -.2, t: -.14 }, V2: { st: -.06 }, V3: { st: -.04 } } },
  rv: { hr: 52, title: 'Right-sided and posterior leads', rows: [['V4R', 'V7'], ['V8', 'V9']], mod: { V4R: { st: .16, t: .14 } } },
};
function ecgY(t, L) {
  return (L.p || 0) * eG(t, .10, .022) - (L.q || 0) * eG(t, .232, .008) + (L.r || 0) * eG(t, .255, .011) - (L.s || 0) * eG(t, .284, .012)
    + (L.st || 0) * eStep(.285, .315, t) * (1 - eStep(.46, .6, t)) + (L.t || 0) * eG(t, .5, .058);
}
function drawECG(cv, kind) {
  const S = ECG_SETS[kind], cssW = cv.clientWidth || 600, dpr = Math.min(2, devicePixelRatio || 1), W = 1000, rowH = 150, H = 46 + S.rows.length * rowH;
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssW * dpr * H / W); cv.style.aspectRatio = `${W}/${H}`;
  const c = cv.getContext('2d'), k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = '#fff6f4'; c.fillRect(0, 0, W, H);
  for (let x = 0; x <= W; x += 4) { c.strokeStyle = x % 20 ? '#f8d9d5' : '#eeaaa3'; c.lineWidth = x % 20 ? .5 : .9; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  for (let y = 0; y <= H; y += 4) { c.strokeStyle = y % 20 ? '#f8d9d5' : '#eeaaa3'; c.lineWidth = y % 20 ? .5 : .9; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.fillStyle = '#333'; c.font = '600 15px system-ui, sans-serif'; c.fillText(`${S.title}   ·   25 mm/s   ·   10 mm/mV`, 12, 22);
  const RR = 60 / S.hr, pxs = 100, mv = 40;
  S.rows.forEach((row, ri) => {
    const y0 = 46 + ri * rowH + rowH * .6, colW = W / row.length;
    row.forEach((lead, ci) => {
      const L = Object.assign({}, ECG_BASE[lead], S.mod[lead]), x0 = ci * colW;
      c.fillStyle = '#222'; c.font = '700 15px system-ui, sans-serif'; c.fillText(lead, x0 + 8, y0 - rowH * .42);
      if (ci) { c.strokeStyle = '#222'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0 - 16); c.lineTo(x0, y0 + 16); c.stroke(); }
      c.strokeStyle = '#111'; c.lineWidth = 1.35; c.lineJoin = 'round'; c.beginPath();
      for (let x = 0; x <= colW; x += .5) { const T = (x0 + x) / pxs + .45, y = y0 - ecgY(T % RR, L) * mv - .6 * Math.sin(T * 1.3) ; x ? c.lineTo(x0 + x, y) : c.moveTo(x0 + x, y); }
      c.stroke();
    });
  });
}

/* ---------- laboratory report ---------- */
function labHTML(m) {
  return `<div class="xlab"><div class="xlabh"><b>${m.title}</b><span>MAKMAL · HOSPITAL KAYELL</span></div><table><tr><th>Test</th><th>Result</th><th>Unit</th><th>Reference</th></tr>${m.rows.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${r[2] || ''}</td><td>${r[3] || ''}</td></tr>`).join('')}</table>${m.note ? `<p>${m.note}</p>` : ''}</div>`;
}

/* ---------- radiographs (schematic) ---------- */
let xrN = 0;
const xrWrap = (vb, body, mark) => { const id = 'xrf' + (++xrN); return `<svg class="xray" viewBox="${vb}" role="img" aria-label="Radiograph"><defs><filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.7"/></filter></defs><rect width="100%" height="100%" fill="#050505"/><g filter="url(#${id})">${body}</g>${mark}</svg>`; };
function xrChest(o) {
  o = o || {}; const ten = o.tension, sh = ten ? 34 : 0; let b = '';
  b += '<path d="M60 70 Q200 20 340 70 L372 170 Q384 330 366 440 L34 440 Q16 330 28 170 Z" fill="#3b3b3b"/>';                       // soft tissue
  b += `<path d="M${ten ? 182 : 186} 78 Q${ten ? 58 : 82} 84 ${ten ? 46 : 62} 230 Q${ten ? 40 : 56} ${ten ? 372 : 340} ${ten ? 150 : 120} ${ten ? 378 : 352} Q${ten ? 200 : 182} ${ten ? 380 : 340} ${ten ? 196 : 186} 240 Z" fill="${ten ? '#000' : '#141414'}"/>`;   // image-left lung (patient's right)
  b += `<path d="M${214 + sh} 78 Q${318 + sh * .4} 84 338 230 Q344 340 280 352 Q${222 + sh} 340 ${214 + sh} 240 Z" fill="#161616"/>`;       // image-right lung
  b += `<rect x="${192 + sh * .5}" y="40" width="17" height="400" fill="#7d7d7d" opacity=".55"/>`;                                    // spine
  b += `<path d="M${200} 30 Q${200 + sh * .2} 80 ${200 + sh} 150" stroke="#0c0c0c" stroke-width="13" fill="none" opacity=".8"/>`;        // trachea
  b += `<path d="M${188 + sh} 190 Q${176 + sh} 300 ${150 + sh} 356 L${286 + sh * .6} 358 Q${300 + sh * .6} 250 ${236 + sh} 180 Z" fill="#8f8f8f"/>`;   // heart and mediastinum
  b += `<path d="M20 ${ten ? 392 : 360} Q120 ${ten ? 384 : 322} 200 ${ten ? 392 : 364} L200 440 L20 440 Z" fill="#858585"/><path d="M200 372 Q290 330 380 368 L380 440 L200 440 Z" fill="#858585"/>`;   // diaphragm
  for (let i = 0; i < 9; i++) {                                                                                                          // ribs
    const y = 88 + i * (30), g = ten ? 1.12 : 1;
    b += `<path d="M196 ${y} Q110 ${y - 26} ${52 - (ten ? 6 : 0)} ${y + 44 * g}" stroke="#a8a8a8" stroke-width="6" fill="none" opacity=".42"/>`;
    b += `<path d="M206 ${y} Q292 ${y - 26} 348 ${y + 44}" stroke="#a8a8a8" stroke-width="6" fill="none" opacity=".42"/>`;
  }
  b += '<path d="M196 86 Q130 62 58 80" stroke="#bdbdbd" stroke-width="9" fill="none" opacity=".75"/><path d="M206 86 Q272 62 342 80" stroke="#bdbdbd" stroke-width="9" fill="none" opacity=".75"/>';   // clavicles
  const marks = (x, dir) => [0, 1, 2, 3].map(i => `<path d="M${x} ${200 + i * 8} q${dir * 34} ${-34 + i * 26} ${dir * 78} ${-52 + i * 44}" stroke="#585858" stroke-width="2.2" fill="none" opacity=".75"/>`).join('');
  if (ten) b += '<ellipse cx="176" cy="232" rx="20" ry="46" fill="#6c6c6c"/>'; else b += marks(178, -1);                                  // collapsed lung or normal markings
  b += marks(224 + sh, 1);
  if (o.fractures) b += [3, 4, 5].map(i => { const y = 88 + i * 30; return `<rect x="84" y="${y + 6}" width="9" height="16" fill="#0a0a0a"/><path d="M78 ${y + 24} l14 -9" stroke="#d0d0d0" stroke-width="5.5"/>`; }).join('');
  if (o.tube) b += '<path d="M8 318 Q70 300 104 236 Q128 170 142 112" stroke="#f2f2f2" stroke-width="3.4" fill="none"/><path d="M8 318 Q70 300 104 236 Q128 170 142 112" stroke="#111" stroke-width="1" fill="none"/>';
  return xrWrap('0 0 400 440', b, '<text x="26" y="44" font-size="26" font-weight="800" fill="#e6e6e6" font-family="sans-serif">R</text><text x="300" y="430" font-size="11" fill="#9a9a9a" font-family="sans-serif">AP SUPINE · PORTABLE</text>');
}
function xrPelvis() {
  const gap = 30; let b = '<ellipse cx="210" cy="160" rx="205" ry="150" fill="#2f2f2f"/>';
  b += '<path d="M176 40 L244 40 L232 150 Q210 172 188 150 Z" fill="#a9a9a9"/>';                                                         // sacrum
  b += '<path d="M168 52 Q60 20 38 110 Q36 168 104 176 Q150 150 178 120 Z" fill="#9c9c9c"/><path d="M256 52 Q360 20 382 110 Q384 168 316 176 Q270 150 242 120 Z" fill="#9c9c9c"/>';   // iliac wings
  b += '<path d="M180 46 L172 128" stroke="#050505" stroke-width="9"/><path d="M246 46 L250 128" stroke="#141414" stroke-width="2.5"/>';   // SI joints: image-left widened
  b += '<ellipse cx="210" cy="168" rx="70" ry="46" fill="#3a3a3a"/>';                                                                    // pelvic inlet
  b += `<path d="M104 176 Q140 196 ${210 - gap} 212" stroke="#b0b0b0" stroke-width="15" fill="none"/><path d="M316 176 Q280 196 ${210 + gap} 212" stroke="#b0b0b0" stroke-width="15" fill="none"/>`;   // superior rami
  b += `<path d="M112 262 Q150 262 ${210 - gap} 226" stroke="#a6a6a6" stroke-width="13" fill="none"/><path d="M308 262 Q270 262 ${210 + gap} 226" stroke="#a6a6a6" stroke-width="13" fill="none"/>`;   // inferior rami
  b += '<ellipse cx="146" cy="226" rx="24" ry="17" fill="#1c1c1c"/><ellipse cx="274" cy="226" rx="24" ry="17" fill="#1c1c1c"/>';       // obturator foramina
  b += '<circle cx="84" cy="196" r="30" fill="#b8b8b8"/><circle cx="336" cy="196" r="30" fill="#b8b8b8"/>';                            // femoral heads
  b += '<path d="M66 214 Q40 250 52 300 L96 300 Q92 250 104 222 Z" fill="#adadad"/><path d="M354 214 Q380 250 368 300 L324 300 Q328 250 316 222 Z" fill="#adadad"/>';   // femora
  return xrWrap('0 0 420 300', b, '<text x="18" y="34" font-size="22" font-weight="800" fill="#e6e6e6" font-family="sans-serif">R</text><text x="320" y="290" font-size="11" fill="#9a9a9a" font-family="sans-serif">AP PELVIS</text>');
}
function xrLeg() {
  let b = '<path d="M62 0 Q30 120 44 240 Q58 380 84 440 L170 440 Q186 380 196 250 Q208 120 182 0 Z" fill="#454545"/>';                 // soft tissue
  b += '<path d="M104 0 Q96 200 112 440 L144 440 Q150 200 146 0 Z" fill="#c9c9c9"/><path d="M116 0 Q112 200 122 440 L134 440 Q138 200 134 0 Z" fill="#9b9b9b"/>';   // tibia, with medulla
  b += '<path d="M168 6 Q176 210 160 436 L172 436 Q190 210 180 6 Z" fill="#b5b5b5"/>';                                                  // fibula
  const gas = [[62, 70, 6, 34, -6], [70, 130, 5, 46, 4], [58, 210, 7, 40, -3], [74, 262, 4, 30, 6], [66, 330, 6, 38, -4], [88, 180, 3, 52, 2], [190, 150, 4, 36, 5], [186, 250, 5, 42, -4], [84, 90, 3, 26, 8]];
  b += gas.map(g => `<ellipse cx="${g[0]}" cy="${g[1]}" rx="${g[2]}" ry="${g[3]}" transform="rotate(${g[4]} ${g[0]} ${g[1]})" fill="#080808" opacity=".9"/>`).join('');
  b += [[56, 160, 5], [80, 300, 4], [72, 36, 4], [192, 204, 3], [60, 380, 5], [90, 236, 3]].map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="#080808"/>`).join('');
  return xrWrap('0 0 240 440', b, '<text x="12" y="30" font-size="20" font-weight="800" fill="#e6e6e6" font-family="sans-serif">L</text><text x="150" y="430" font-size="10" fill="#9a9a9a" font-family="sans-serif">AP TIB/FIB</text>');
}

/* ---------- common ---------- */
// which result an action produced, given what had been done when it was ordered
function xMediaOf(st, id, r) {
  const a = st.acts.find(x => x[0] === id), m = a && a[4].m; if (!m) return null;
  const t = r && r.acts[id] != null ? r.acts[id] : 1e9, done = x => r && r.acts[x] != null && r.acts[x] <= t;
  if (m.k === 'xr' && m.v === 'chest') return { k: 'xr', label: a[2], html: xrChest(m.trauma ? (done('decomp') ? { fractures: 1, tube: done('ctube') } : { tension: 1, fractures: 1 }) : {}) };
  if (m.k === 'xr') return { k: 'xr', label: a[2], html: m.v === 'pelvis' ? xrPelvis() : xrLeg() };
  if (m.k === 'ecg') return { k: 'ecg', label: a[2], html: `<canvas class="xecg" data-ecg="${m.v}"></canvas>` };
  return { k: 'lab', label: a[2], html: labHTML(m) };
}
function xMediaInit(root) { root.querySelectorAll('canvas[data-ecg]').forEach(cv => drawECG(cv, cv.dataset.ecg)); }
function xLightOpen(st, id, r) {
  const m = xMediaOf(st, id, r), L = $('xLight'); if (!m) return;
  L.innerHTML = `<div class="xlbox ${m.k}"><div class="xlhead"><b>${m.label}</b><button class="btn sm ghost" id="xLClose">Close ✕</button></div><div class="xlbody">${m.html}</div></div>`;
  L.classList.add('on'); xMediaInit(L);
}
function xLightClose() { const L = $('xLight'); L.classList.remove('on'); L.innerHTML = ''; }
$('xLight').addEventListener('click', e => { if (e.target.id === 'xLight' || e.target.closest('#xLClose')) xLightClose(); });
