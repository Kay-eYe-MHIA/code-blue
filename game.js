// Code Blue — simulation engine. Plain script, no dependencies.
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TS = 4;                       // simulated seconds per real second
const mmss = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- storage (optional; the game works without it) ---------- */
const KEY = 'kodbiru.v1';
let save = { stars: {}, best: {}, cpr: 0, quiz: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

/* ---------- audio ---------- */
let AC = null, muted = false;
function wake() { if (muted) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } }
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
function tone(f, d, type, v, f2) {
  if (!AC || muted || AC.state !== 'running') return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
}

/* ---------- ECG waveforms: value in about [-1, 1.2] at time t (seconds) ---------- */
const TAU = Math.PI * 2, sin = Math.sin;
const gs = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
function beat(p, o) {
  o = o || {}; let y = 0;
  if (!o.noP) y += 0.12 * gs(p, 0.10, 0.025);
  if (o.wide) y += -0.3 * gs(p, 0.22, 0.03) + 1.0 * gs(p, 0.29, 0.045) - 0.55 * gs(p, 0.40, 0.06) - 0.2 * gs(p, 0.56, 0.07);
  else y += -0.1 * gs(p, 0.235, 0.008) + 1.0 * gs(p, 0.25, 0.012) - 0.22 * gs(p, 0.27, 0.01) + (o.st ? 0.3 * gs(p, 0.33, 0.05) : 0) + 0.25 * gs(p, 0.45, 0.05);
  return y;
}
function reg(t, hr, o) { const per = 60 / hr; let p = t % per; if (per < 0.62) p *= 0.62 / per; return beat(p, o); }
const afT = [0];
function afWave(t) {
  t = t % 600;
  while (afT[afT.length - 1] < t + 2) { const n = afT.length, r = Math.abs(sin(n * 12.9898) * 43758.5453) % 1; afT.push(afT[n - 1] + 0.42 + 0.4 * r); }
  let i = afT.length - 1; while (afT[i] > t) i--;
  return beat(t - afT[i] + 0.2, { noP: 1 }) + beat(t - afT[i + 1] + 0.2, { noP: 1 }) + 0.04 * sin(TAU * 6.1 * t) + 0.03 * sin(TAU * 7.7 * t + 1);
}
const DEF_HR = { sinus: 75, brady: 44, stach: 128, stemi: 82, svt: 190, pea: 110, vt: 180, pvt: 180, chb: 34, paced: 70 };
function wave(k, t, hr) {
  hr = hr || DEF_HR[k];
  switch (k) {
    case 'sinus': case 'brady': case 'stach': case 'pea': return reg(t, hr);
    case 'stemi': return reg(t, hr, { st: 1 });
    case 'svt': return reg(t, hr, { noP: 1 });
    case 'af': return afWave(t);
    case 'vt': case 'pvt': { const ph = TAU * t * hr / 60; return 0.85 * sin(ph) + 0.28 * sin(2 * ph + 1.1); }
    case 'tdp': { const ph = TAU * t * 3.7; return (0.15 + 0.85 * Math.abs(sin(TAU * t / 3.2))) * (0.85 * sin(ph) + 0.2 * sin(2 * ph + 1)); }
    case 'vf': return 0.5 * sin(TAU * 5.1 * t + 2 * sin(TAU * 0.7 * t)) * (0.55 + 0.45 * sin(TAU * 0.31 * t + 1)) + 0.25 * sin(TAU * 8.3 * t + sin(TAU * 1.1 * t)) + 0.08 * sin(TAU * 13 * t);
    case 'asys': return 0.02 * sin(TAU * 0.3 * t) + 0.008 * sin(TAU * 9 * t);
    case 'chb': return 0.12 * gs(t % 0.705, 0.1, 0.025) + beat(t % 1.76, { noP: 1, wide: 1 });
    case 'paced': { const p = t % (60 / 70); return (p < 0.014 ? 1.15 : 0) + beat(p + 0.17, { noP: 1, wide: 1 }); }
  }
  return 0;
}
const ORGANISED = k => !['vf', 'asys', 'tdp'].includes(k);

/* ---------- sweeping monitor ---------- */
class Monitor {
  constructor(cv, get) { this.cv = cv; this.ctx = cv.getContext('2d'); this.get = get; this.x = 0; this.t = 0; this.w = 0; this.last = [0, 0, 0]; this.prevE = 0; this.lastBeep = 0; }
  size() {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(this.cv.clientWidth * d), h = Math.round(this.cv.clientHeight * d);
    if (w && (w !== this.cv.width || h !== this.cv.height)) { this.cv.width = w; this.cv.height = h; this.x = 0; this.d = d; }
    return this.cv.width > 0;
  }
  frame(dt) {
    if (!this.size()) return;
    const s = this.get(), c = this.ctx, W = this.cv.width, H = this.cv.height, d = this.d || 1;
    if (!s.on) { c.clearRect(0, 0, W, H); this.x = 0; return; }
    const pxs = W / 6;                                   // 6 seconds across the screen
    let n = Math.max(1, Math.round(pxs * dt));
    const rows = s.rows === 1 ? [[0.5, 0.36, '#3ddc84']] : [[0.30, 0.22, '#3ddc84'], [0.68, 0.10, '#4cc9f0'], [0.88, 0.10, "#ffe66d"]];
    c.lineWidth = 1.8 * d; c.lineJoin = 'round';
    while (n--) {
      const x0 = this.x, x1 = x0 + 1; this.t += 1 / pxs; const t = this.t;
      c.clearRect(x1, 0, 14 * d, H);
      const vals = [this.ecg(t, s), this.pleth(t, s), this.capno(t, s)];
      rows.forEach((r, i) => {
        const y = H * r[0] - vals[i] * H * r[1];
        if (x0 > 0) { c.strokeStyle = r[2]; c.beginPath(); c.moveTo(x0, this.last[i]); c.lineTo(x1, y); c.stroke(); }
        this.last[i] = y;
      });
      if (s.beep && !s.cpr && vals[0] > 0.6 && this.prevE <= 0.6 && t - this.lastBeep > 0.22) { this.lastBeep = t; tone(880, 0.07, 'square', 0.025); }
      this.prevE = vals[0];
      this.x = x1 >= W ? 0 : x1;
    }
  }
  ecg(t, s) {
    if (s.cpr) return 0.55 * sin(TAU * 1.85 * t) + 0.18 * sin(TAU * 3.7 * t + 0.6) + 0.07 * sin(41 * t) + 0.22 * wave(s.ecg, t, s.hr);
    if (s.pacing) { const p = t % (60 / 70); return s.capture ? wave('paced', t) : (p < 0.014 ? 1.0 : 0) + wave('chb', t); }
    return wave(s.ecg, t, s.hr) + 0.012 * sin(50 * t);
  }
  pleth(t, s) {
    if (s.pulse) { const per = 60 / (s.hr || 80), p = (t % per) / per; return (gs(p, 0.25, 0.1) + 0.4 * gs(p, 0.55, 0.12)) * (s.weak ? 0.45 : 1) - 0.4; }
    if (s.cpr) return 0.35 * (s.q || 0.5) * sin(TAU * 1.85 * t);
    return 0;
  }
  capno(t, s) {
    if (!s.vent) return 0;
    const p = t % 6, h = clamp((s.co2 || 0) / 50, 0, 1);
    return (p > 0.6 && p < 2.6 ? h * Math.min(1, (p - 0.6) / 0.25) : p >= 2.6 ? h * Math.max(0, 1 - (p - 2.6) / 0.2) : 0) * 1.6 - 0.8;
  }
}

/* ---------- navigation ---------- */
let screen = 'home';
function go(id) {
  screen = id; voxStop();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  scrollTo(0, 0);
  if (id === 'home') renderHome();
  if (id === 'cpr') cprReset();
  if (id === 'quiz') quizReset();
  if (id === 'staff') renderStaff();
  if (id === 'mci') mciReset();
  if (id === 'exam') examHome();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const to = b.dataset.go;
  if (to === 'cases') { const i = CASES.findIndex(c => !save.stars[c.id]); openBrief(i < 0 ? 0 : i); } else go(to);
});
$('muteBtn').onclick = () => { muted = !muted; if (muted) voxStop(); $('muteBtn').textContent = 'Sound: ' + (muted ? 'off' : 'on'); };

function renderHome() {
  const total = CASES.reduce((a, c) => a + (save.stars[c.id] || 0), 0);
  const f = total / (CASES.length * 3), rank = f >= 0.9 ? 'Pakar Kecemasan' : f >= 0.55 ? 'Registrar' : f >= 0.25 ? 'Medical Officer' : 'Houseman';
  $('rank').textContent = `Pangkat: ${rank} · ${total}/${CASES.length * 3} ★`;
  $('caseGrid').innerHTML = CASES.map((c, i) => {
    const st = save.stars[c.id] || 0;
    return `<button class="case" data-case="${i}"><span class="no">KES ${String(i + 1).padStart(2, '0')}</span><span class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><b>${c.title}</b><p>${c.sub}</p><span class="df">${c.diff}</span></button>`;
  }).join('');
}
$('caseGrid').onclick = e => { const b = e.target.closest('[data-case]'); if (b) openBrief(+b.dataset.case); };
let briefIdx = 0;
function openBrief(i) { briefIdx = i; const c = CASES[i]; $('bTitle').textContent = `Kes ${i + 1}: ${c.title}`; $('bText').textContent = c.brief; $('bTeam').innerHTML = teamSVG(); go('brief'); }
$('startCase').onclick = () => startCase(briefIdx, $('crowdChk').checked);

/* ============================================================
   SIMULATION
   ============================================================ */
let S = null;
const SHOCKABLE = r => r === 'vf' || r === 'pvt' || r === 'tdp';
const stage = () => S.c.stages[S.si];
const arrest = () => !S.pulse;

function startCase(i, crowd) {
  S = {
    ci: i, c: CASES[i], t: 0, score: 0, ledger: [], errors: 0, si: 0, st: null, pulse: false, ecg: 'sinus', hr: 0, bp: null,
    mon: false, iv: false, bvm: false, ett: false, cpr: false, work: 0, compIdx: 0, perf: 100, arrestT: 0, cprT: 0, off: 0, cycle: 0,
    shocks: 0, adr: 0, adrT: -1e9, amio: 0, atro: 0, mg: 0, combo: 0, maxCombo: 0, crowd: !!crowd, evOK: 0, sedated: false, causeFixed: false,
    d: { mode: 'defib', J: 200, charged: false, clear: 0, ma: 0, pacing: false }, capture: false,
    rosc: false, roscT: 0, over: false, busy: {}, done: {}, evi: 0, prompts: [], tab: 'assess', flags: {}, fx: null,
  };
  S.events = S.c.events.slice();
  if (crowd) { shuffle(CROWD_EVENTS.slice()).slice(0, 2).forEach((e, k) => S.events.push(Object.assign({ t: 35 + k * 150 }, e))); S.events.sort((a, b) => a.t - b.t); }
  $('gTitle').textContent = `Kes ${i + 1}: ${S.c.title}${crowd ? ' · SYIF SESAK' : ''} — ${S.c.sub}`;
  $('log').innerHTML = ''; $('prompt').innerHTML = '';
  $('scene').innerHTML = sceneSVG();
  gotoStage(0, true);
  say('SN', S.pulse ? 'Doktor! Patient baru masuk Zon Merah. Vital signs tak cantik.' : 'Doktor! Patient collapse — tak respond, tak bernafas!', 'bad');
  say('SYS', 'You are the team leader. Start with the Assess and CPR tabs.');
  if (crowd) say('SN', 'Jabatan sesak teruk hari ni, doktor — 185% kapasiti. Semua orang stretched, benda jadi lambat sikit.', 'info');
  go('game'); renderTabs(); renderPanel(); refresh();
}

function gotoStage(i, first) {
  const prev = first ? null : stage();
  if (i === 'rosc') { S.rosc = true; S.roscT = S.t; S.pulse = true; S.ecg = 'sinus'; S.hr = 96; S.bp = [98, 58]; return; }
  if (i === 'stable') {
    S.pulse = true; S.bp = [116, 72];
    if (prev.fix !== 'pace') { S.ecg = 'sinus'; S.hr = 86; } else S.hr = 70;
    say('SN', `Alhamdulillah. BP ${S.bp[0]}/${S.bp[1]}, patient lebih selesa.`, 'good');
    S.winning = true; const me = S; setTimeout(() => { if (S === me) end(true); }, 2600); return;
  }
  S.si = i; const st = stage();
  S.st = { shocks: 0, cpr: 0, t0: S.t, vagal: false, aden6: false, idDone: false };
  S.ecg = st.r; S.hr = st.hr || DEF_HR[st.r] || 0; S.pulse = !!st.pulse; S.bp = st.bp ? st.bp.slice() : null;
  if (prev && prev.pulse && st.pulse) { say('SN', `Doktor, BP jatuh — ${st.bp[0]}/${st.bp[1]}! Patient makin drowsy.`, 'bad'); pt(-30, 'Delay: patient became unstable'); }
  if (prev && prev.pulse && !st.pulse) {
    S.d.pacing = false; S.capture = false; S.cycle = 0; S.flags.firstCPR = false;
    say('SN', 'Doktor!! Patient tak respond — NO PULSE! Code blue!', 'bad'); tone(300, 0.6, 'sawtooth', 0.06, 150);
  }
}

/* ---------- log, score, prompts ---------- */
function say(who, text, cls) {
  const name = TEAM[who] || (who === 'SYS' ? 'INFO' : who);
  const p = document.createElement('p'); if (cls) p.className = cls;
  p.innerHTML = `<span class="who ${who}">${name}</span>${text}`;
  const L = $('log'); L.appendChild(p); L.scrollTop = L.scrollHeight;
  speak(who, text);
}
function pt(n, msg) {
  if (n < 0) { S.errors++; S.combo = 0; } else if (n > 0) { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); if (S.combo >= 3) n += Math.min(S.combo, 10) * 2; }
  S.score += n;
  S.ledger.push({ t: S.t, n, msg });
  if (n < 0) { say('SYS', `✗ ${msg} (${n})`, 'bad'); tone(160, 0.25, 'sawtooth', 0.05); }
  else if (n > 0) say('SYS', `✓ ${msg} (+${n})`, 'good');
}
function ask(title, choices, ttl, onTimeout) { S.prompts.push({ title, choices, ttl: ttl || 12000, t0: 0, onTimeout }); renderPrompt(); tone(1200, 0.12, 'sine', 0.05); }
function renderPrompt() {
  const p = S.prompts[0], el = $('prompt');
  if (!p) { el.innerHTML = ''; return; }
  if (!p.t0) p.t0 = performance.now();
  el.innerHTML = `<div class="pcard"><b>${p.title}</b><div class="opts" style="justify-content:flex-start">${p.choices.map((c, i) => `<button data-pc="${i}">${c.l}</button>`).join('')}</div><div class="pt" id="ptBar"></div></div>`;
}
$('prompt').onclick = e => {
  const b = e.target.closest('[data-pc]'); if (!b || !S) return;
  const p = S.prompts.shift(); p.choices[+b.dataset.pc].cb(); renderPrompt();
};

/* ---------- timed team tasks ---------- */
function task(id, ms, fn) {
  if (S.busy[id]) return;
  if (S.crowd) ms *= 1.4;
  const me = S; S.busy[id] = { t0: performance.now(), ms };
  setTimeout(() => { if (S !== me || me.over) return; delete me.busy[id]; fn(); renderPanel(); }, ms);
  renderPanel();
}

/* ---------- actions ---------- */
const A = {
  monitor() { task('monitor', 1500, () => { S.mon = true; pt(S.t < 45 ? 30 : 10, 'Monitor and defib pads attached'); say('PPP', 'Pads on, monitor on. Rhythm kat screen, doktor.'); }); },
  pulse() {
    const early = S.cpr && S.cycle > 8 && S.cycle < 80 && !S.rosc;
    if (S.cpr) stopCPR();
    say('MO', 'Stop compressions. Rhythm and pulse check.');
    task('pulse', 2200, () => {
      if (early) pt(-15, 'Rhythm check too early — compressions interrupted before 2 minutes');
      S.cycle = 0;
      if (S.pulse) {
        if (S.rosc) { say('PPP', 'Ada pulse, doktor! Carotid kuat!', 'good'); pt(150, 'ROSC recognised'); return end(true); }
        const st = stage();
        if (st.fix === 'pace' && S.capture) { say('PPP', 'Femoral pulse 70, ikut pacer. Mechanical capture confirmed.', 'good'); pt(120, 'Pacing capture confirmed with a pulse'); return gotoStage(st.next); }
        say('PPP', `Pulse ada, ${S.hr}/min, ${st.unstable ? 'lemah' : 'regular'}. BP ${Math.round(S.bp[0])}/${Math.round(S.bp[1])}.`);
      } else {
        say('PPP', 'Tak ada pulse, doktor!', 'bad');
        if (!S.mon) return say('SN', 'Monitor belum pasang — we cannot see the rhythm.', 'info');
        if (!S.st.idDone) {
          S.st.idDone = true; const want = stage().r, me = S;
          const opt = (k, l) => ({ l, cb() { if (k === want) pt(50, 'Rhythm identified: ' + l); else pt(-30, `Wrong rhythm call — this is ${{ vf: 'VF', pvt: 'pulseless VT', pea: 'PEA', asys: 'asystole', tdp: 'torsades de pointes' }[want]}`); } });
          ask('No pulse. Look at the monitor — what is the rhythm?', [opt('vf', 'Ventricular fibrillation'), opt('pvt', 'Pulseless VT'), opt('tdp', 'Torsades (polymorphic VT)'), opt('pea', 'PEA'), opt('asys', 'Asystole')], 10000, () => { if (S === me) pt(-20, 'No rhythm call made'); });
        }
      }
    });
  },
  cpr() {
    if (S.cpr) { stopCPR(); say('MO', 'Stop CPR.'); return; }
    if (S.pulse && !S.rosc) { say('PPK', 'Eh doktor, patient ada pulse lagi ni!'); return pt(-80, 'CPR ordered on a patient with a pulse'); }
    S.cpr = true;
    if (!S.flags.firstCPR) { S.flags.firstCPR = true; pt(S.arrestT < 30 ? 50 : 15, S.arrestT < 30 ? 'CPR started promptly' : 'CPR started (late)'); }
    else if (S.flags.postShock && S.off < 14) pt(20, 'Compressions resumed immediately after the shock');
    S.flags.postShock = false; S.off = 0; S.flags.offWarn = false;
    say('PPK', 'Start compressions! Satu, dua, tiga…');
  },
  swap() {
    if (!S.cpr) return say('SN', 'No one is compressing right now, doktor.');
    if (S.work >= 85 && S.work <= 160) pt(15, 'Compressor swapped at 2 minutes');
    S.work = 0; S.compIdx ^= 1; say(S.compIdx ? 'HO' : 'PPK', 'Tukar! Saya ambil alih compressions.');
  },
  bvm() { S.bvm = true; pt(20, 'Bag-valve-mask with 15 L/min oxygen'); say('PPP', arrest() ? 'Bagging, 30:2 dengan compressions.' : 'High-flow oxygen on.'); },
  ett() { if (S.pulse && !S.rosc) { return pt(-30, 'Intubating an awake patient — not needed now'); } task('ett', 4000, () => { if (S.ett) return; S.ett = true; S.bvm = true; pt(25, 'Intubated, capnography confirmed'); if (S.c.cause === 'hypoxia' && !S.causeFixed) { S.causeFixed = true; pt(120, 'Airway secured, 100% oxygen — Hypoxia treated'); } say('PPP', 'Tube masuk, 22 cm. EtCO₂ waveform ada.'); }); },
  iv() { task('iv', 3000, () => { S.iv = true; pt(20, 'IV access secured'); say('SN', 'Branula 18G masuk, right antecubital. Flush okay.'); }); },
  hx() { info('hx', 2000, 'Waris', S.c.hx); },
  exam() { info('exam', 2500, 'HO', 'Examination: ' + S.c.exam); },
  pocus() { info('pocus', 3200, 'HO', 'POCUS: ' + S.c.pocus); },
  vbg() { if (S.busy.vbg || S.done.vbg) return say('SN', S.done.vbg ? 'VBG: ' + S.c.vbg : 'VBG tengah run, doktor.', 'info'); say('SN', 'VBG sent to the blood gas machine.'); info('vbg', 7000, 'SN', 'VBG result: ' + S.c.vbg); },

  // --- defibrillator ---
  mode(m) { const d = S.d; d.mode = m; if (m !== 'pacer' && d.pacing) { d.pacing = false; S.capture = false; } tone(700, 0.05); },
  jUp() { stepJ(1); }, jDn() { stepJ(-1); },
  charge() {
    if (!S.mon) return say('PPP', 'Pads belum lekat, doktor!', 'info');
    const withCPR = S.cpr; tone(400, 2.1, 'sawtooth', 0.03, 1800);
    task('charge', 2200, () => { S.d.charged = true; S.d.chargedAt = performance.now(); tone(1800, 0.5, 'square', 0.03); if (withCPR && arrest() && !S.flags.chargeCPR) { S.flags.chargeCPR = true; pt(15, 'Charged during compressions — minimal pause'); } say('PPP', `Charged ${S.d.J} J${S.d.mode === 'sync' ? ', SYNC on' : ''}.`); });
  },
  clear() { if (S.cpr) stopCPR(); S.d.clear = performance.now(); say('MO', 'Semua jauh! Oxygen away! CLEAR!'); say('PPK', 'Clear!'); },
  shock() {
    const d = S.d, st = stage();
    if (!d.charged) return say('PPP', 'Belum charge, doktor.', 'info');
    const safe = performance.now() - d.clear < 7000;
    if (S.pulse === false && d.mode === 'sync' && (st.r === 'vf' || st.r === 'tdp')) { say('PPP', 'SYNC on — machine cari R wave, tak jumpa. No shock delivered!', 'bad'); return pt(-30, 'SYNC left on in a pulseless chaotic rhythm: shock blocked'); }
    d.charged = false; d.clear = 0; S.cpr = false;
    tone(90, 0.35, 'square', 0.12, 40); $('scene').classList.remove('flash'); void $('scene').offsetWidth; $('scene').classList.add('flash');
    if (!safe) { S.flags.unsafe = true; pt(-150, 'Shock without "CLEAR" — a team member was touching the trolley'); say('HO', 'ADOI!! Doktor, saya pegang katil lagi!', 'bad'); }
    S.flags.postShock = true; S.cycle = 0;
    if (S.rosc) return pt(-150, 'Shocked a patient who already had ROSC — check the pulse first');
    if (!S.pulse) {
      if (!SHOCKABLE(st.r)) return pt(-120, (st.r === 'asys' ? 'Asystole' : 'PEA') + ' is not shockable');
      if (d.J < 150) return pt(-20, 'Energy too low for defibrillation (use 150–200 J biphasic)');
      S.st.shocks++; S.shocks++; pt(100, `Shock ${S.shocks} delivered at ${d.J} J`);
      say('SN', `Shock ${S.shocks} at ${mmss(S.t)}. Resume CPR, doktor?`);
      if (met(st.need)) gotoStage(st.next);
      return;
    }
    // patient with a pulse
    if (st.fix === 'cardiovert') {
      if (d.mode !== 'sync') { pt(-100, 'Unsynchronised shock on a patient with a pulse — degenerated to VF'); return gotoStage(S.c.stages.findIndex((x, i) => i > S.si && !x.pulse)); }
      if (!S.sedated) { pt(-50, 'Cardioversion without sedation on an awake patient'); say('Waris', 'ARGHHH!! (patient screams)', 'bad'); }
      if (d.J < st.minJ) { pt(-10, 'Cardioversion energy too low — no conversion'); return say('PPP', 'Still tachy, doktor. Naikkan energy?'); }
      pt(120, `Synchronised cardioversion ${d.J} J — converted to sinus rhythm`); return gotoStage(st.next);
    }
    if (st.fix === 'adenosine') {
      if (d.mode !== 'sync') { pt(-120, 'Unsynchronised shock on a stable patient'); return gotoStage(2); }
      pt(-60, 'Cardioverted a stable SVT before trying vagal manoeuvres and adenosine'); return gotoStage(st.next);
    }
    pt(-120, 'Shock is not a treatment for bradycardia');
  },
  maUp() { S.d.ma = clamp(S.d.ma + 10, 0, 140); pace(); }, maDn() { S.d.ma = clamp(S.d.ma - 10, 0, 140); pace(); },
  pacer() {
    const d = S.d; if (!S.mon) return say('PPP', 'Pads belum lekat, doktor!', 'info');
    d.pacing = !d.pacing; if (!d.pacing) { S.capture = false; return; }
    if (stage().fix !== 'pace' || !S.pulse) { d.pacing = false; return pt(-40, 'Pacing is not indicated for this rhythm'); }
    say('PPP', 'Pacer on, demand mode, rate 70. Naikkan mA sampai capture.'); if (d.ma < 30) d.ma = 30; pace();
  },

  // --- drugs ---
  adr() { drug('adr', () => {
    if (S.pulse && !S.rosc) return pt(-80, 'Adrenaline 1 mg bolus given to a patient with a pulse');
    const st = stage(), since = S.t - S.adrT;
    if (S.adr > 0 && since < 170) pt(-40, 'Adrenaline repeated too soon (every 3–5 minutes)');
    else if (SHOCKABLE(st.r) && S.shocks < 2 && !S.rosc) pt(-15, 'Adrenaline before the 2nd shock (give after shock 2)');
    else pt(60, `Adrenaline 1 mg IV (dose ${S.adr + 1})`);
    S.adr++; S.adrT = S.t; S.flags.adrNag = false; say('SN', `Adrenaline 1 mg given at ${mmss(S.t)}, flushed 20 ml.`);
  }); },
  amio() { drug('amio', () => {
    const st = stage();
    const fastU = st.r === 'vt' || st.r === 'af';
    if (S.pulse && !S.rosc) return pt(fastU ? -20 : -40, fastU ? 'Amiodarone delays cardioversion in an unstable tachycardia' : 'Amiodarone is not indicated here');
    if (st.r === 'tdp' && !S.rosc) return pt(-40, 'Amiodarone prolongs the QT — avoid in torsades');
    if (!SHOCKABLE(st.r)) return pt(-40, 'Amiodarone in a non-shockable rhythm');
    if (S.amio >= 2) return say('SN', 'Dah dua dose amiodarone, doktor. Max.', 'info');
    if (S.shocks < 3) pt(-10, 'Amiodarone before the 3rd shock (early)'); else pt(60, `Amiodarone ${S.amio ? 150 : 300} mg IV`);
    S.amio++; say('SN', `Amiodarone ${S.amio === 1 ? 300 : 150} mg given.`);
  }); },
  atro() { drug('atro', () => {
    const st = stage();
    if (!S.pulse || S.rosc) return pt(-40, 'Atropine is not used in cardiac arrest');
    if (st.r !== 'chb') return pt(-40, 'Atropine in a tachycardia');
    S.atro++; if (S.atro === 1) pt(40, 'Atropine 1 mg IV'); else if (S.atro > 3) pt(-20, 'Atropine beyond the 3 mg maximum');
    say('SN', `Atropine ${S.atro} mg total. Heart rate masih ${S.hr}. No response.`);
  }); },
  aden6() { adenosine(6); }, aden12() { adenosine(12); },
  vagal() {
    const st = stage(); if (st.fix !== 'adenosine') return pt(-10, 'Vagal manoeuvre has no role here');
    task('vagal', 2500, () => { if (!S.st.vagal) pt(40, 'Modified Valsalva manoeuvre attempted'); S.st.vagal = true; say('HO', 'Blow dalam syringe 15 saat, baring, angkat kaki… still 190, boss. Tak convert.'); });
  },
  mg() { drug('mg', () => {
    const st = stage();
    if (st.r !== 'tdp' || S.rosc) return pt(-20, 'Magnesium has no indication here');
    S.mg++; if (S.mg === 1) pt(80, 'Magnesium sulphate 2 g IV for torsades'); say('SN', 'Magnesium 2 g given, doktor.');
  }); },
  oxy() { if (S.ett) return say('PPP', 'Tube dah masuk, 100% oxygen running.', 'info'); A.ett(); },
  sedate() { drug('sedate', () => {
    if (!S.pulse || S.rosc) return pt(-20, 'Sedation is not needed during cardiac arrest');
    const st = stage(), useful = st.fix === 'cardiovert' || st.fix === 'pace';
    if (!S.sedated && useful) pt(30, 'Sedation and analgesia before the procedure');
    S.sedated = true; say('SN', 'IV midazolam 2 mg, fentanyl 50 mcg given. Patient mengantuk.');
  }); },
  infusion() { drug('infusion', () => {
    const st = stage();
    if (!S.pulse || S.rosc) return pt(-20, 'In cardiac arrest give adrenaline as 1 mg boluses');
    if (st.fix !== 'pace') return pt(-40, 'Adrenaline infusion is not indicated here');
    pt(100, 'Adrenaline infusion 2–10 mcg/min for unstable bradycardia'); S.hr = 64; say('SN', 'Adrenaline infusion running. Heart rate naik 64.'); gotoStage(st.next);
  }); },
  // --- reversible causes ---
  fluid() { cause('fluid', 'hypovol', 'IV crystalloid bolus 20 ml/kg', -10, true); },
  blood() { cause('blood', 'hypovol', 'Safe-O blood transfusion', -40, true); },
  calcium() { cause('calcium', 'hyperk', 'Calcium gluconate 10% + insulin-dextrose', -30, true); },
  bicarb() { cause('bicarb', 'x', 'Sodium bicarbonate 8.4% 50 ml', -25, true); },
  needle() { cause('needle', 'tension', 'Chest decompression (finger thoracostomy)', -60); },
  peric() { cause('peric', 'tamponade', 'Pericardiocentesis', -60); },
  lysis() { cause('lysis', 'thrombosis', 'Thrombolysis (tenecteplase)', -80, true); },
  d50() { cause('d50', 'hypoglyc', 'Dextrose 50% 50 ml', -20, true); },
};
function stopCPR() { S.cpr = false; }
function stepJ(dir) { const L = [50, 100, 150, 200], d = S.d; d.J = L[clamp(L.indexOf(d.J) + dir, 0, 3)]; if (d.charged) { d.charged = false; say('PPP', 'Energy changed — disarmed. Charge again.', 'info'); } tone(600 + d.J, 0.05); }
function pace() {
  const d = S.d, st = stage(); if (!d.pacing) return;
  const cap = st.fix === 'pace' && d.ma >= 70;
  if (cap && !S.capture) {
    say('PPP', `Capture at ${d.ma} mA! Every spike ada QRS. Check pulse, doktor?`, 'good');
    if (!S.sedated && !S.flags.pacePain) { S.flags.pacePain = true; pt(-20, 'Pacing an awake patient without analgesia'); say('Waris', '"Aduh… sakit dada, doktor…"', 'bad'); }
  }
  S.capture = cap;
}
function info(id, ms, who, text) {
  task(id, ms, () => { if (!S.done[id]) { S.done[id] = true; pt(15, { hx: 'History taken', exam: 'Patient examined', pocus: 'Bedside ultrasound', vbg: 'VBG reviewed' }[id]); } say(who, text, 'info'); });
}
function drug(id, fn) {
  if (!S.iv) return say('SN', 'Tak ada line lagi, doktor! No IV access.', 'info');
  task(id, 1300, fn);
}
function adenosine(dose) { drug('aden' + dose, () => {
  const st = stage();
  if (!S.pulse || S.rosc) return pt(-40, 'Adenosine is not used in cardiac arrest');
  if (st.r !== 'svt') return pt(-60, `Adenosine in ${{ vt: 'unstable VT', af: 'atrial fibrillation', chb: 'heart block' }[st.r] || 'this rhythm'} — not indicated`);
  if (st.fix !== 'adenosine') { pt(-20, 'Unstable SVT: cardioversion should not be delayed for adenosine'); return say('SN', 'No change, doktor. BP masih rendah.'); }
  S.fx = { ecg: 'asys', until: performance.now() + 2400 };
  if (dose === 6) {
    if (!S.st.aden6) pt(S.st.vagal ? 40 : 25, 'Adenosine 6 mg rapid push' + (S.st.vagal ? '' : ' (a vagal manoeuvre first is preferred)'));
    S.st.aden6 = true; say('SN', 'Adenosine 6 mg, rapid push, flush! …pause… balik laju. Still SVT.');
  } else {
    if (!S.st.aden6) pt(-15, 'Adenosine 12 mg without trying 6 mg first'); else pt(60, 'Adenosine 12 mg rapid push — converted');
    say('SN', 'Adenosine 12 mg! …flat seketika… sinus rhythm, doktor!', 'good'); gotoStage(st.next);
  }
}); }
function cause(id, target, label, wrong, needIV) {
  if (needIV && !S.iv) return say('SN', 'Tak ada line lagi, doktor! No IV access.', 'info');
  if (S.done[id]) return say('SN', label + ' — dah bagi, doktor.', 'info');
  task(id, 2500, () => {
    S.done[id] = true; const need = S.c.cause;
    if (target === need) { if (!S.causeFixed) { S.causeFixed = true; pt(120, `${label} — ${CAUSES[need]} treated`); } else pt(10, label); say('HO', label + ' done.', 'good'); }
    else if (id === 'bicarb' && need === 'hyperk') { pt(15, label + ' (useful adjunct in hyperkalaemia)'); }
    else { pt(wrong, label + ' — no indication found'); }
  });
}
function met(n) { return (n.mg || 0) <= S.mg && (n.shocks || 0) <= S.st.shocks && (n.adr || 0) <= S.adr && (!n.cause || S.causeFixed) && (n.cpr || 0) <= S.st.cpr; }

/* ---------- tick ---------- */
function tick(dtReal) {
  if (!S || S.over || screen !== 'game') return;
  const dt = dtReal * TS, st = stage(); S.t += dt;
  // charge times out
  if (S.d.charged && performance.now() - S.d.chargedAt > 30000) { S.d.charged = false; say('PPP', 'Defib disarmed (timeout).', 'info'); renderPanel(); }
  if (S.winning) return refresh();
  if (arrest()) {
    S.arrestT += dt;
    if (S.cpr) {
      S.cprT += dt; S.st.cpr += dt; S.cycle += dt; S.work += dt;
      const q = quality(); S.perf -= dt * (0.02 + (1 - q) * 0.22) * (S.bvm || S.arrestT < 90 ? 1 : 1.5);
      if (S.cycle >= 120 && !S.flags.cyc) { S.flags.cyc = true; say('SN', 'Dua minit, doktor! Rhythm check — and tukar compressor.', 'info'); tone(990, 0.15); }
      if (S.cycle < 5) S.flags.cyc = false;
      if (S.work > 150 && !S.flags.tired) { S.flags.tired = true; say(S.compIdx ? 'HO' : 'PPK', 'Penat dah ni doktor… compressions makin cetek.', 'bad'); }
      if (S.work < 5) S.flags.tired = false;
    } else {
      S.off += dt; S.perf -= dt * 0.42;
      if (S.off > 45 && !S.flags.offWarn) { S.flags.offWarn = true; say('SN', 'Doktor! Tak ada siapa buat CPR!', 'bad'); tone(500, 0.3, 'square', 0.05); }
    }
    if (S.adr > 0 && S.t - S.adrT > 250 && !S.flags.adrNag) { S.flags.adrNag = true; say('SN', 'Doktor, dah 4 minit lebih since last adrenaline.', 'info'); }
    if (!SHOCKABLE(st.r) && met(st.need)) gotoStage(st.next);
    if (S.perf <= 0) return end(false);
  } else if (S.rosc) {
    const el = S.t - S.roscT;
    if (el > 70 && !S.flags.roscHint) { S.flags.roscHint = true; say('SN', 'Doktor, EtCO₂ tiba-tiba naik 46!', 'good'); if (S.cpr) say('PPK', 'Eh — patient bergerak! Tangan dia tolak saya!', 'good'); }
    if (el > 230) { pt(60, 'ROSC recognised late'); return end(true); }
  } else {
    // peri-arrest: the patient slowly deteriorates
    const el = S.t - S.st.t0, f = el / st.limit;
    if (!(st.fix === 'pace' && S.capture)) { S.bp[0] = st.bp[0] - 14 * f; S.bp[1] = st.bp[1] - 8 * f; }
    if (f > 0.6 && !S.flags['det' + S.si]) { S.flags['det' + S.si] = true; say('SN', `Doktor, BP ${Math.round(S.bp[0])}/${Math.round(S.bp[1])} — makin turun!`, 'bad'); }
    if (el > st.limit) gotoStage(st.failTo);
  }
  // scripted interruptions
  const ev = S.events[S.evi];
  if (ev && S.t >= ev.t && !S.prompts.length) {
    S.evi++; const me = S; speak(ev.who, ev.text);
    ask(ev.text, shuffle(ev.choices.map(c => ({ l: c.l, cb() { if (c.ok) S.evOK++; pt(c.ok ? 40 : -30, c.fb); } }))), 14000, () => { if (S === me) pt(-15, 'Team question left unanswered'); });
  }
  const p = S.prompts[0];
  if (p && p.t0) {
    const f = (performance.now() - p.t0) / p.ttl, bar = $('ptBar'); if (bar) bar.style.width = (100 - f * 100) + '%';
    if (f >= 1) { S.prompts.shift(); p.onTimeout && p.onTimeout(); renderPrompt(); }
  }
  refresh();
}
function quality() { return S.work < 100 ? 1 : Math.max(0.4, 1 - (S.work - 100) / 110 * 0.6); }

/* ---------- display ---------- */
function monState() {
  if (!S) return { on: false };
  const fx = S.fx && performance.now() < S.fx.until;
  const vent = S.bvm || S.ett, q = quality();
  return {
    on: S.mon, ecg: fx ? S.fx.ecg : S.ecg, hr: S.hr, cpr: S.cpr, q, pulse: S.pulse && !fx, weak: stage().unstable && !S.winning,
    vent, co2: co2(), pacing: S.d.pacing, capture: S.capture, beep: ORGANISED(S.ecg) && !fx,
  };
}
function co2() { return S.pulse ? (S.rosc ? 46 : 36) : S.cpr ? Math.round(8 + 11 * quality()) : 4; }
let lastRefresh = 0;
function refresh() {
  const now = performance.now(); if (now - lastRefresh < 120) return; lastRefresh = now;
  $('gClock').textContent = mmss(S.t); $('gScore').textContent = S.score; $('gCombo').textContent = '×' + S.combo; $('gCombo').style.color = S.combo >= 3 ? 'var(--amber)' : '';
  const cr = $('crowd'); if (cr) cr.style.display = S.crowd ? '' : 'none';
  $('noSig').style.display = S.mon ? 'none' : 'grid';
  const m = S.mon, vf = !ORGANISED(S.ecg);
  $('vHR').textContent = !m ? '--' : S.cpr ? 'CPR' : S.d.pacing && S.capture ? 70 : vf ? '---' : S.hr;
  $('vHR').parentNode.classList.toggle('alarm', m && !S.cpr && (vf || (S.pulse && !S.rosc && !S.winning && (S.hr > 150 || S.hr < 40) && !S.capture)));
  $('vSp').textContent = !m ? '--' : S.pulse ? (stage().unstable && !S.winning && !S.rosc ? 91 : 98) : S.cpr && S.bvm ? 84 : '--';
  $('vBP').textContent = m && S.pulse && S.bp ? Math.round(S.bp[0]) + '/' + Math.round(S.bp[1]) : '--/--';
  $('vCO').textContent = m && (S.bvm || S.ett) ? co2() : '--';
  const q = quality();
  $('bCycle').textContent = S.cpr ? mmss(S.cycle) : '--:--'; $('bCycleBar').style.width = clamp(S.cycle / 120 * 100, 0, 100) + '%';
  $('bCycleBar').style.background = S.cycle >= 120 ? 'var(--amber)' : 'var(--cyan)';
  $('bQual').textContent = S.cpr ? (q > 0.85 ? 'Good' : q > 0.6 ? 'Tiring' : 'Poor') : arrest() ? 'NO CPR' : '--';
  $('bQualBar').style.width = (S.cpr ? q * 100 : 0) + '%'; $('bQualBar').style.background = q > 0.85 ? 'var(--green)' : q > 0.6 ? 'var(--amber)' : 'var(--red)';
  $('bPerf').textContent = Math.round(S.perf) + '%'; $('bPerfBar').style.width = S.perf + '%'; $('bPerfBar').style.background = S.perf > 60 ? 'var(--green)' : S.perf > 30 ? 'var(--amber)' : 'var(--red)';
  $('bShock').textContent = S.shocks; $('bAdr').textContent = S.adr; $('bAmio').textContent = S.amio ? (S.amio === 1 ? '300 mg' : '450 mg') : '0';
  $('bAdrT').textContent = S.adr ? mmss(S.t - S.adrT) + ' ago' : '';
  $('scene').classList.toggle('pumping', S.cpr);
  const cl = $('wallClock'); if (cl) cl.textContent = mmss(S.t);
  [['compPPK', 0], ['compHO', 1], ['sideHO', 0], ['sidePPK', 1]].forEach(([id, v]) => { const e = $(id); if (e) e.style.display = S.compIdx === v ? '' : 'none'; });
  document.querySelectorAll('#panel .pg').forEach(el => { const b = S.busy[el.dataset.id]; el.style.width = b ? clamp((now - b.t0) / b.ms * 100, 0, 100) + '%' : '0'; });
  const sh = document.querySelector('[data-a="shock"]'); if (sh) sh.classList.toggle('hot', S.d.charged);
}

const TABS = [['assess', 'Assess'], ['cpr', 'CPR & Airway'], ['defib', 'Defib / Pacer'], ['drugs', 'Ubat · Drugs'], ['causes', 'Hs & Ts']];
function renderTabs() { $('tabs').innerHTML = TABS.map(t => `<button data-tab="${t[0]}" class="${S.tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join(''); }
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; renderTabs(); renderPanel(); };
function btn(a, title, sub, cls) { const busy = S.busy[a]; return `<button class="act ${cls || ''}" data-a="${a}" ${busy ? 'disabled' : ''}><b>${title}</b><span>${sub || ''}</span><i class="pg" data-id="${a}"></i></button>`; }
function renderPanel() {
  if (!S || S.over) return; const d = S.d; let h = '';
  if (S.tab === 'assess') h = btn('pulse', 'Rhythm & pulse check', 'Pauses CPR · 10 s') + btn('monitor', S.mon ? 'Monitor attached ✓' : 'Attach monitor + pads', 'ECG, SpO₂, defib pads', S.mon ? 'on' : '')
    + btn('hx', 'History from waris', 'What happened?') + btn('exam', 'Examine patient', 'Chest, neck, limbs') + btn('vbg', 'VBG + electrolytes', 'Result takes a while') + btn('pocus', 'Bedside ultrasound', 'Heart, lungs, IVC');
  if (S.tab === 'cpr') h = btn('cpr', S.cpr ? 'STOP CPR' : 'START CPR', S.cpr ? 'Compressions running' : '100–120/min, 5–6 cm', S.cpr ? 'on' : 'red') + btn('swap', 'Tukar compressor', 'Swap every 2 minutes')
    + btn('bvm', S.bvm ? 'BVM + O₂ ✓' : 'BVM + O₂ 15 L/min', 'Ventilate 30:2', S.bvm ? 'on' : '') + btn('ett', S.ett ? 'Intubated ✓' : 'Intubate (ETT)', 'With capnography', S.ett ? 'on' : '') + btn('iv', S.iv ? 'IV access ✓' : 'IV access (branula)', 'Needed for all drugs', S.iv ? 'on' : '');
  if (S.tab === 'defib') {
    const mb = m => `<button data-a="mode:${m}" class="${d.mode === m ? 'on' : ''}">${m.toUpperCase()}</button>`;
    h = `<div class="defib"><div class="dbox"><small>MODE</small><div class="mini">${mb('defib')}${mb('sync')}${mb('pacer')}</div></div>`;
    if (d.mode === 'pacer') h += `<div class="dbox"><small>RATE</small><b>70</b></div><div class="dbox"><small>OUTPUT mA</small><b>${d.ma}</b><div class="mini"><button data-a="maDn">−</button><button data-a="maUp">+</button></div></div>` + btn('pacer', d.pacing ? 'STOP PACING' : 'START PACING', S.capture ? 'Capture ✓' : d.pacing ? 'No capture yet' : 'Transcutaneous', d.pacing ? 'on' : '');
    else h += `<div class="dbox"><small>ENERGY (J)</small><b>${d.J}</b><div class="mini"><button data-a="jDn">−</button><button data-a="jUp">+</button></div></div>` + btn('charge', d.charged ? 'CHARGED ✓' : 'CHARGE', 'Keep CPR going', d.charged ? 'on' : '') + btn('clear', 'CLEAR!', '“Semua jauh!”') + btn('shock', '⚡ SHOCK', d.mode === 'sync' ? 'Synchronised' : 'Unsynchronised', 'red');
    h += '</div>';
  }
  if (S.tab === 'drugs') h = btn('adr', 'Adrenaline 1 mg', 'IV bolus · 1:10,000') + btn('amio', 'Amiodarone', S.amio ? '150 mg IV' : '300 mg IV') + btn('atro', 'Atropine 1 mg', 'IV bolus') + btn('vagal', 'Vagal manoeuvre', 'Modified Valsalva')
    + btn('aden6', 'Adenosine 6 mg', 'Rapid push + flush') + btn('aden12', 'Adenosine 12 mg', 'Rapid push + flush') + btn('sedate', 'Sedation + analgesia', 'Midazolam / fentanyl') + btn('infusion', 'Adrenaline infusion', '2–10 mcg/min') + btn('mg', 'Magnesium 2 g', 'IV over 1–2 min');
  if (S.tab === 'causes') h = btn('oxy', 'Airway + 100% O₂', 'Hypoxia') + btn('fluid', 'IV fluid bolus', 'Hypovolaemia') + btn('blood', 'Safe-O blood', 'Haemorrhage') + btn('calcium', 'Calcium + insulin-dextrose', 'Hyperkalaemia') + btn('bicarb', 'Sodium bicarbonate', 'Acidosis / hyperK / TCA')
    + btn('needle', 'Decompress chest', 'Tension pneumothorax') + btn('peric', 'Pericardiocentesis', 'Tamponade') + btn('lysis', 'Thrombolysis', 'Pulmonary embolism / MI') + btn('d50', 'Dextrose 50%', 'Hypoglycaemia');
  $('panel').innerHTML = h;
}
$('panel').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || !S || S.over || S.winning) return;
  const [a, arg] = b.dataset.a.split(':'); A[a](arg); renderPanel(); lastRefresh = 0; refresh();
};
$('quitBtn').onclick = () => { if (S) S.over = true; go('home'); };

// Staff figures: flat poster-style cartoons with slim arms and legs. Uniforms are a simplified reading
// of the usual Malaysian public-hospital dress code and can differ between hospitals.
const SKIN = ['#f3cba4', '#e3ad82', '#bd7f55', '#8a5a3c'], WHITE = '#fbfcfd', DARK = '#26262e';
const U = {                                                    // uniforms by jawatan
  scrubs: { top: '#6fa3df', bottom: '#6fa3df', vneck: 1, steth: 1, shoe: '#f2f4f6' },
  coat: shirt => ({ top: shirt, coat: 1, tie: '#2c4f9e', bottom: DARK, shoe: '#17171a' }),
  penyeliaJ: { top: '#232a63', bottom: '#232a63', tunic: 1, long: 1, shoe: '#17171a' },
  ketuaJ: { top: '#3f9fd6', bottom: '#3f9fd6', tunic: 1, long: 1, shoe: '#fff' },
  kup: { top: '#27b0c4', bottom: '#27b0c4', vneck: 1, shoe: '#fff' },
  jt: { top: WHITE, bottom: WHITE, tunic: 1, long: 1, shoe: '#fff' },
  jtMale: { top: WHITE, bottom: '#1f2a44', epaul: 1, shoe: '#17171a' },
  ppp: tie => ({ top: WHITE, bottom: DARK, tie, epaul: 1, shoe: '#17171a' }),
  pppKanan: tie => ({ top: '#9fe3c4', bottom: DARK, tie, shoe: '#17171a' }),
  ppk: { top: WHITE, bottom: WHITE, shoe: '#fff' },
};
const who = (skin, hair, extra) => Object.assign({ skin: SKIN[skin], hair }, extra);
const mk = (...parts) => Object.assign({}, ...parts);
const LOOK = {                                                 // the resus team
  MO:  mk(U.scrubs, who(1, '#2b2a33'), { name: 'Anda (MO)' }),
  HO:  mk(U.scrubs, who(0, '#17171c', { specs: 1 }), { name: 'Dr Wei Jie' }),
  SN:  mk(U.jt, who(1, '#222', { tudung: WHITE }), { name: 'SN Aishah' }),
  PPP: mk(U.ppp('#2c4f9e'), who(3, '#121212'), { name: 'PPP Ravi' }),
  PPK: mk(U.ppk, who(2, '#2e1f15'), { name: 'Abang Din' }),
};
const F = { bob: 1, cap: 1 };                                  // woman without tudung, with nurse cap
const STAFF = [                                                // every jawatan in the staff guide
  ['Pegawai & profesional kesihatan bersekutu', 'Kot putih', [
    ['Pegawai Perubatan', mk(U.coat('#8fb8ea'), who(0, '#1d1d22'))],
    ['Pegawai Perubatan (Kecemasan)', LOOK.MO],
    ['Pegawai Farmasi', mk(U.coat('#f6c9d6'), who(1, '#222', { tudung: '#f29bb8' }))],
    ['Pegawai Dietetik', mk(U.coat('#f5d76e'), who(3, '#161616', { bob: 1 }))],
    ['Pegawai Kerja Sosial', mk(U.coat('#e2574c'), who(0, '#1b1b1f', { bob: 1 }), { tie: 0 })],
    ['Optometris', mk(U.coat('#b9a7e6'), who(1, '#2a1c14', { specs: 1 }))],
    ['Jurupulih Fisioterapi', mk(U.coat('#9fd8c0'), who(2, '#161616'))],
    ['Jurupulih Carakerja', mk(U.coat('#ffd3a8'), who(1, '#222', { tudung: '#7fb7e6' }))],
    ['Jurupulih Percakapan', mk(U.coat('#cfe3f7'), who(0, '#3a2416', { bob: 1 }), { tie: 0 })],
    ['Jurupulih Pendengaran', mk(U.coat('#d9d9de'), who(3, '#111'))],
    ['Juruteknologi Makmal', mk(U.coat('#a9d5f5'), who(1, '#222', { tudung: '#5b6bb0' }))],
    ['Juru X-ray', mk(U.coat('#c9e7b0'), who(2, '#1a1a1a', { specs: 1 }))]]],
  ['Jururawat', 'Nurses', [
    ['Penyelia Jururawat', mk(U.penyeliaJ, who(1, '#222', { tudung: WHITE }))],
    ['Penyelia Jururawat', mk(U.penyeliaJ, who(3, '#111', F))],
    ['Ketua Jururawat', mk(U.ketuaJ, who(1, '#222', { tudung: WHITE }))],
    ['Ketua Jururawat', mk(U.ketuaJ, who(0, '#1b1b1f', F))],
    ['Jururawat Terlatih KUP', mk(U.kup, who(1, '#1d1d22'))],
    ['Jururawat Terlatih KUP', mk(U.kup, who(3, '#111', F), { tunic: 1 })],
    ['Jururawat Terlatih', LOOK.SN],
    ['Jururawat Terlatih', mk(U.jt, who(0, '#1b1b1f', F))],
    ['Jururawat Terlatih (L)', mk(U.jtMale, who(1, '#1d1d22'))],
    ['Jururawat Pergigian', mk(U.jt, who(1, '#222', { tudung: WHITE, trim: '#e8c93a' }))],
    ['Jururawat Pergigian', mk(U.jt, who(2, '#161616', F), { trim: '#e8c93a' })],
    ['Jururawat Masyarakat', mk(U.jt, who(0, '#222', { tudung: WHITE, trim: '#8a6fd1' }))],
    ['Jururawat Masyarakat', mk(U.jt, who(3, '#111', F), { trim: '#8a6fd1' })]]],
  ['Penolong Pegawai Perubatan', 'Assistant medical officers', [
    ['Penyelia PPP', mk(U.pppKanan('#1f2a44'), who(0, '#1d1d22'))],
    ['PPP Kanan', mk(U.pppKanan('#2c4f9e'), who(1, '#1d1d22'))],
    ['Penolong Pegawai Perubatan', LOOK.PPP],
    ['Penolong Pegawai Perubatan', mk(U.jt, who(1, '#222', { tudung: WHITE }), { epaul: 1 })]]],
  ['Pembantu Perawatan Kesihatan', 'Healthcare assistants', [
    ['PPK', LOOK.PPK],
    ['PPK', mk(U.ppk, who(1, '#222', { tudung: WHITE }), { tunic: 1, long: 1 })],
    ['PPK', mk(U.ppk, who(3, '#111', { bob: 1 }), { tunic: 1 })]]],
];
function fig(role, x, y, o) {
  o = o || {}; const L = typeof role === 'string' ? LOOK[role] : role, s = L.skin, hy = y - 4;
  const isW = c => c === WHITE, ol = c => isW(c) ? 'stroke="#93a1a8" stroke-width=".7"' : '';
  const line = (x1, y1, x2, y2, c, w) => (isW(c) ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#93a1a8" stroke-width="${w + 1.3}" stroke-linecap="round"/>` : '') + `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  let h = `<g ${o.id ? `id="${o.id}"` : ''} class="${o.cls || ''}">`;
  // slim legs and small shoes
  [-7.5, 1.5].forEach(dx => { h += `<rect x="${x + dx}" y="${y + 56}" width="6" height="50" rx="2" fill="${L.bottom}" ${ol(L.bottom)}/><ellipse cx="${x + dx + 3 + (dx < 0 ? -1.5 : 1.5)}" cy="${y + 107}" rx="5.200" ry="2.600" fill="${L.shoe}" stroke="#6f7c82" stroke-width=".6"/>`; });
  // slim arms
  const sleeve = L.coat ? WHITE : L.top, long = L.long || L.coat;
  [-1, 1].forEach(g => {
    const x1 = x + g * 14, y1 = y + 19, x2 = o.press ? x + g * 3 : x + g * 19, y2 = o.press ? y + 76 : y + 57, f = long ? 0.88 : 0.36;
    h += line(x1, y1, x2, y2, s, 4.4) + line(x1, y1, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, sleeve, 6.2) + `<circle cx="${x2}" cy="${y2}" r="3" fill="${s}"/>`;
  });
  // torso
  const bot = y + (L.tunic ? 68 : 60), T = b => `M${x - 14} ${b} L${x - 15.5} ${y + 22} q0 -7 7 -7 h17 q7 0 7 7 L${x + 14} ${b} z`;
  h += `<rect x="${x - 4}" y="${y + 6}" width="8" height="11" rx="3" fill="${s}"/>`;
  h += `<path d="${T(bot)}" fill="${L.top}" ${ol(L.top)}/>`;
  if (L.vneck) h += `<path d="M${x - 7} ${y + 15} l7 10 l7 -10 z" fill="${s}"/><rect x="${x + 4}" y="${y + 30}" width="7" height="6" rx="1" fill="none" stroke="#0003" stroke-width=".8"/>`;
  else if (!L.tudung || L.coat) h += `<path d="M${x - 6} ${y + 15} l6 6 l6 -6" fill="#fff" stroke="#0003" stroke-width=".8"/>`;
  if (L.tie) h += `<path d="M${x - 2} ${y + 20} h4 l1.800 17 l-3.800 5 l-3.800 -5z" fill="${L.tie}"/>`;
  else if (!L.vneck && !L.coat) h += `<path d="M${x} ${y + 22} v${bot - y - 24}" stroke="#0002" stroke-width=".8"/>`;
  if (L.coat) {
    const side = g => `M${x + g * 15.5} ${y + 74} V${y + 22} q0 -7 ${-g * 7} -7 h${-g * 3.500} L${x + g * 3} ${y + 40} V${y + 74} z`;
    h += `<path d="${side(-1)}" fill="${WHITE}" ${ol(WHITE)}/><path d="${side(1)}" fill="${WHITE}" ${ol(WHITE)}/><path d="M${x - 5} ${y + 15} l-5 9 l6 6 M${x + 5} ${y + 15} l5 9 l-6 6" fill="none" stroke="#93a1a8" stroke-width=".8"/>`;
  }
  if (L.epaul) h += `<rect x="${x - 15}" y="${y + 15}" width="8" height="3.200" rx="1" fill="#1f2a44"/><rect x="${x + 7}" y="${y + 15}" width="8" height="3.200" rx="1" fill="#1f2a44"/>`;
  if (!L.vneck) h += `<rect x="${x + 5.5}" y="${y + 27}" width="6" height="3.600" rx=".8" fill="#1f2a44"/><rect x="${x + 6.5}" y="${y + 31}" width="4" height="5" rx=".6" fill="#fff" stroke="#93a1a8" stroke-width=".5"/>`;
  if (L.steth) h += `<path d="M${x - 7} ${y + 16} q-4 20 7 23 q11 -3 7 -23" fill="none" stroke="#22252b" stroke-width="1.800" stroke-linecap="round"/><circle cx="${x + 8}" cy="${y + 40}" r="2.800" fill="#d5dce1" stroke="#22252b"/>`;
  // head
  if (L.tudung) {
    h += `<path d="M${x - 16} ${hy + 1} q0 -19 16 -19 q16 0 16 19 q0 13 7 21 q-23 7 -46 0 q7 -8 7 -21z" fill="${L.tudung}" ${ol(L.tudung)}/>`;
    if (L.trim) h += `<ellipse cx="${x}" cy="${hy + 0.5}" rx="11.300" ry="12.300" fill="${L.trim}"/>`;
    h += `<ellipse cx="${x}" cy="${hy + 1}" rx="9.800" ry="10.800" fill="${s}"/>`;
  } else {
    if (L.bob) h += `<path d="M${x - 14} ${hy + 14} q-4 -32 14 -32 q18 0 14 32 q-14 4 -28 0z" fill="${L.hair}"/>`;
    h += `<circle cx="${x - 12}" cy="${hy + 2}" r="2.600" fill="${s}"/><circle cx="${x + 12}" cy="${hy + 2}" r="2.600" fill="${s}"/><circle cx="${x}" cy="${hy}" r="12.500" fill="${s}"/>`;
    h += L.bob ? `<path d="M${x - 13} ${hy + 1} q-2 -15 13 -15 q15 0 13 15 q-3 -8 -10 -9 q-9 0 -16 9z" fill="${L.hair}"/>`
      : `<path d="M${x - 13} ${hy - 1} q-3 -17 13 -17 q16 0 13 17 q-2 -7 -6 -8 q-8 2 -15 0 q-3 2 -5 8z" fill="${L.hair}"/>`;
    if (L.cap) h += `<path d="M${x - 9} ${hy - 12} l2 -7 h14 l2 7z" fill="#fff" stroke="#93a1a8" stroke-width=".7"/>` + (L.trim ? `<path d="M${x - 8.3} ${hy - 14.500} h16.600" stroke="${L.trim}" stroke-width="2"/>` : '');
  }
  h += `<circle cx="${x - 4.2}" cy="${hy + 1.5}" r="1.400" fill="#1a1a1a"/><circle cx="${x + 4.2}" cy="${hy + 1.5}" r="1.400" fill="#1a1a1a"/><path d="M${x - 3.2} ${hy + 6} q3.200 2.600 6.400 0" fill="none" stroke="#7a3b2e" stroke-width="1.100" stroke-linecap="round"/>`;
  if (L.specs) h += `<g fill="none" stroke="#1b1b1f" stroke-width=".9"><circle cx="${x - 4.2}" cy="${hy + 1.5}" r="3.400"/><circle cx="${x + 4.2}" cy="${hy + 1.5}" r="3.400"/></g>`;
  if (L.name && !o.noLabel) { const w = L.name.length * 5.2 + 10; h += `<rect x="${x - w / 2}" y="${y - 38}" width="${w}" height="12" rx="6" fill="#142027" opacity=".88"/><text x="${x}" y="${y - 29}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">${L.name}</text>`; }
  return h + '</g>';
}
function teamSVG() {
  const roles = [['MO', 'Pegawai Perubatan'], ['HO', 'Pegawai Perubatan Siswazah'], ['SN', 'Jururawat Terlatih'], ['PPP', 'Pen. Peg. Perubatan'], ['PPK', 'Pemb. Perawatan Kesihatan']];
  return `<svg viewBox="0 0 500 180" role="img" aria-label="Your team">${roles.map((r, i) => fig(r[0], 50 + i * 100, 50) + `<text x="${50 + i * 100}" y="174" text-anchor="middle" font-size="8" fill="#27404c">${r[1]}</text>`).join('')}</svg>`;
}
function renderStaff() {
  $('staffList').innerHTML = STAFF.map(g => `<h3>${g[0]} <small>· ${g[1]}</small></h3><div class="sgrid">${g[2].map(m =>
    `<figure><svg viewBox="0 0 70 118" role="img" aria-label="${m[0]}">${fig(m[1], 35, 24, { noLabel: 1 })}</svg><figcaption>${m[0]}</figcaption></figure>`).join('')}</div>`).join('');
}
function sceneSVG() {
  return `<svg viewBox="0 0 520 230" role="img" aria-label="Resuscitation bay">
  <rect width="520" height="150" fill="#f3e6c8"/><rect y="150" width="520" height="80" fill="#cdbf9c"/><rect y="118" width="520" height="8" fill="#7fb69b"/>
  <g stroke="#bcae8b" stroke-width="1">${[0, 65, 130, 195, 260, 325, 390, 455].map(x => `<line x1="${x}" y1="150" x2="${x - 30}" y2="230"/>`).join('')}</g>
  <rect x="10" y="6" width="130" height="30" rx="3" fill="#a1161b"/><text x="75" y="19" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">ZON MERAH</text><text x="75" y="31" text-anchor="middle" font-size="7.5" fill="#ffd9d9">RESUSITASI · KATIL R1</text>
  <rect x="412" y="6" width="98" height="38" rx="4" fill="#111"/><text x="461" y="19" text-anchor="middle" font-size="8" fill="#8fa6ae">CODE CLOCK</text><text id="wallClock" x="461" y="38" text-anchor="middle" font-size="17" font-weight="700" fill="#e5484d" font-family="monospace">00:00</text>
  <rect x="150" y="6" width="70" height="24" rx="2" fill="#fff" stroke="#7fb69b"/><text x="185" y="16" text-anchor="middle" font-size="7.5" font-weight="700" fill="#0b6b4f">CUCI TANGAN</text><text x="185" y="25" text-anchor="middle" font-size="6.500" fill="#27404c">7 langkah · 5 masa</text>
  <rect x="316" y="6" width="86" height="24" rx="2" fill="#fff8d6" stroke="#f5a524"/><text x="359" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="#8a5a12">SEORANG WARIS</text><text x="359" y="25" text-anchor="middle" font-size="7" font-weight="700" fill="#8a5a12">SAHAJA</text>
  <rect x="452" y="100" width="58" height="72" rx="4" fill="#c0392b"/><rect x="458" y="108" width="46" height="11" fill="#e9eef0"/><rect x="458" y="125" width="46" height="11" fill="#e9eef0"/><rect x="458" y="142" width="46" height="11" fill="#e9eef0"/><text x="481" y="186" text-anchor="middle" font-size="7.500" font-weight="700" fill="#27404c">TROLI KECEMASAN</text>
  <line x1="40" y1="70" x2="40" y2="186" stroke="#8fa6ae" stroke-width="3"/><rect x="30" y="72" width="20" height="30" rx="4" fill="#cfeaff" stroke="#8fa6ae"/>
  ${fig('SN', 92, 98)}${fig('PPP', 158, 94)}${fig('MO', 340, 96)}
  ${fig('HO', 412, 98, { id: 'sideHO' })}${fig('PPK', 412, 98, { id: 'sidePPK' })}
  ${fig('PPK', 256, 74, { id: 'compPPK', cls: 'comp', press: 1 })}${fig('HO', 256, 74, { id: 'compHO', cls: 'comp', press: 1 })}
  <rect x="150" y="160" width="230" height="14" rx="5" fill="#5d6d74"/><line x1="170" y1="174" x2="170" y2="205" stroke="#5d6d74" stroke-width="5"/><line x1="360" y1="174" x2="360" y2="205" stroke="#5d6d74" stroke-width="5"/><circle cx="170" cy="210" r="7" fill="#333"/><circle cx="360" cy="210" r="7" fill="#333"/>
  <circle cx="184" cy="147" r="12" fill="#c98f62"/><rect class="chest" x="198" y="136" width="124" height="24" rx="11" fill="#e9eef0" stroke="#93a1a8" stroke-width=".7"/><rect x="318" y="141" width="56" height="19" rx="9" fill="#9fc2d6"/>
  <g id="crowd" style="display:none">
    <rect x="10" y="39" width="130" height="15" rx="3" fill="#e5484d"/><text x="75" y="49.500" text-anchor="middle" font-size="8.500" font-weight="800" fill="#fff">KAPASITI 185% · TIADA KATIL</text>
    ${fig(mk({ top: '#d98b5f', bottom: '#4a4a52', shoe: '#333' }, who(2, '#222')), 20, 118, { noLabel: 1 })}${fig(mk({ top: '#8fbf7f', bottom: '#3d3d55', shoe: '#333', tunic: 1, long: 1 }, who(1, '#222', { tudung: '#c96a8a' })), 500, 120, { noLabel: 1 })}${fig(mk({ top: '#e8d27a', bottom: '#555', shoe: '#333' }, who(0, '#555')), 476, 128, { noLabel: 1 })}
    <rect x="-20" y="208" width="130" height="10" rx="4" fill="#5d6d74"/><circle cx="20" cy="199" r="10" fill="#bd7f55"/><rect x="32" y="191" width="80" height="18" rx="8" fill="#d9e3e6" stroke="#93a1a8" stroke-width=".7"/>
    <rect x="404" y="212" width="130" height="10" rx="4" fill="#5d6d74"/><circle cx="498" cy="203" r="10" fill="#e3ad82"/><rect x="408" y="195" width="80" height="18" rx="8" fill="#f3c9c9" stroke="#93a1a8" stroke-width=".7"/>
  </g>
  </svg>`;
}

/* ---------- end of case ---------- */
function end(win) {
  if (S.over) return; S.over = true; S.cpr = false; $('scene').classList.remove('pumping');
  const c = S.c, hadArrest = S.arrestT > 1, ccf = hadArrest ? S.cprT / S.arrestT : null;
  if (win && hadArrest) { S.score += Math.round(S.perf) * 2; S.ledger.push({ t: S.t, n: Math.round(S.perf) * 2, msg: `Brain perfusion preserved: ${Math.round(S.perf)}%` }); }
  if (win && ccf != null) { const b = ccf >= 0.8 ? 150 : ccf >= 0.65 ? 80 : 0; if (b) { S.score += b; S.ledger.push({ t: S.t, n: b, msg: `Chest compression fraction ${Math.round(ccf * 100)}%` }); } }
  if (win && S.crowd) { const b = Math.round(S.score * 0.5); S.score += b; S.ledger.push({ t: S.t, n: b, msg: 'Syif sesak bonus ×1.5' }); }
  const badges = !win ? [] : [[S.errors === 0, 'Zero Error'], [ccf != null && ccf >= 0.85, 'Tangan Tak Lepas (CCF ≥ 85%)'], [S.maxCombo >= 8, `Combo ×${S.maxCombo}`], [S.shocks > 0 && !S.flags.unsafe, 'Clear Champion'],
    [S.evOK === S.events.length && S.events.length > 0, 'Team Leader Tenang'], [S.crowd, 'Survived Syif Sesak'], [hadArrest && S.perf >= 90, 'Otak Selamat (perfusion ≥ 90%)'], [S.t < 180, 'Laju Macam Kilat']].filter(b => b[0]).map(b => b[1]);
  $('dBadges').innerHTML = badges.map(b => `<span>${b}</span>`).join('');
  const stars = !win ? 0 : S.errors === 0 ? 3 : S.errors <= 2 ? 2 : 1;
  if (stars > (save.stars[c.id] || 0)) save.stars[c.id] = stars;
  if (win && S.score > (save.best[c.id] || 0)) save.best[c.id] = S.score; persist();
  win ? [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 140)) : tone(220, 1.2, 'sine', 0.07, 110);
  $('dSign').className = 'sign ' + (win ? 'ok' : 'bad');
  $('dSign').textContent = win ? (hadArrest ? 'ROSC · RETURN OF SPONTANEOUS CIRCULATION' : 'PATIENT STABILISED') : 'RESUSCITATION UNSUCCESSFUL';
  $('dTitle').textContent = win ? (stars === 3 ? 'Mantap, doktor!' : stars === 2 ? 'Bagus — patient selamat' : 'Selamat… tapi banyak nak kena baiki') : 'Time of death ' + mmss(S.t);
  $('dStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const stat = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  $('dStats').innerHTML = stat('SCORE', S.score) + stat('CODE TIME', mmss(S.t)) + stat('ERRORS', S.errors) + stat('SHOCKS', S.shocks) + stat('COMPRESSION FRACTION', ccf == null ? 'n/a' : Math.round(ccf * 100) + '%') + stat('BEST', save.best[c.id] || '—');
  $('dLedger').innerHTML = S.ledger.map(l => `<li class="${l.n < 0 ? 'bad' : 'good'}"><span class="t">${mmss(l.t)}</span><span>${l.msg}</span><span class="p">${l.n > 0 ? '+' : ''}${l.n}</span></li>`).join('');
  const extra = win && hadArrest ? ['Post-ROSC care: secure the airway, SpO₂ 92–98%, MAP ≥ 65, 12-lead ECG, treat the cause, temperature control, ICU referral.'] : !win ? ['Without compressions, brain perfusion falls fast. Start CPR within seconds and keep pauses under 10 seconds.'] : [];
  $('dTeach').innerHTML = c.teach.concat(extra).map(t => `<li>${t}</li>`).join('');
  $('nextBtn').style.display = S.ci < CASES.length - 1 ? '' : 'none';
  setTimeout(() => { if (screen === 'game') go('debrief'); }, win ? 1400 : 2200);
  say('SYS', win ? 'Case complete.' : 'Brain perfusion lost. The team stops resuscitation.', win ? 'good' : 'bad');
}
$('retryBtn').onclick = () => openBrief(S.ci);
let lastCrowd = false;
$('nextBtn').onclick = () => openBrief(S.ci + 1);

/* ============================================================
   CPR DRILL
   ============================================================ */
let D = null, metTimer = null;
function cprReset() {
  D = { on: false, phase: 'comp', n: 0, hits: 0, breaths: 0, good: 0, cyc: 1, last: 0, down: 0 };
  $('cBtn').textContent = 'START'; $('cBtn').className = 'pump'; cprShow();
  $('cTitle').textContent = 'Push hard, push fast';
  $('cBest').textContent = save.cpr ? `Best: ${save.cpr}/120` : '';
  clearInterval(metTimer);
}
function cprShow(bpm) {
  $('cRate').textContent = bpm ? Math.round(bpm) : '--'; $('cCount').textContent = D.phase === 'comp' ? `${D.n}/30` : `${D.breaths}/2 breaths`;
  $('cHit').textContent = D.hits; $('cCyc').textContent = `${Math.min(D.cyc, 3)}/3`;
  if (bpm) $('cNeedle').style.left = clamp((bpm - 60) / 100 * 100, 0, 100) + '%';
}
function cprDown() {
  if (screen !== 'cpr' || D.done) return; const now = performance.now(), b = $('cBtn');
  if (!D.on) { D.on = true; b.textContent = 'PUSH'; clearInterval(metTimer); metTimer = setInterval(() => { if ($('cMet').checked && D.phase === 'comp' && screen === 'cpr') tone(1000, 0.04, 'square', 0.04); }, 545); }
  if (D.phase === 'breath') { D.down = now; return; }
  let bpm = 0;
  if (D.n === 0) D.hits++; else { bpm = 60000 / (now - D.last); if (bpm >= 100 && bpm <= 120) { D.hits++; tone(500, 0.04, 'sine', 0.05); } else tone(200, 0.06, 'sawtooth', 0.04); }
  D.last = now; D.n++;
  if (D.n >= 30) { D.phase = 'breath'; D.breaths = 0; b.textContent = 'BREATH (hold 1 s)'; b.classList.add('breath'); $('cTitle').textContent = 'Give 2 breaths'; }
  cprShow(bpm);
}
function cprUp() {
  if (screen !== 'cpr' || !D.on || D.phase !== 'breath' || !D.down) return;
  const hold = performance.now() - D.down; D.down = 0; D.breaths++;
  if (hold >= 600 && hold <= 1500) { D.good++; tone(700, 0.2, 'sine', 0.05); $('cTitle').textContent = 'Good breath — chest rises'; } else $('cTitle').textContent = hold < 600 ? 'Too short — no chest rise' : 'Too long — stomach inflating';
  if (D.breaths >= 2) {
    D.cyc++; D.phase = 'comp'; D.n = 0; $('cBtn').classList.remove('breath'); $('cBtn').textContent = 'PUSH';
    if (D.cyc > 3) {
      D.done = true; clearInterval(metTimer); const score = D.hits + D.good * 5;
      if (score > save.cpr) { save.cpr = score; persist(); }
      $('cTitle').textContent = `Score ${score}/120 — ${score >= 105 ? 'CPR macam pro!' : score >= 80 ? 'Boleh tahan. Jaga tempo.' : 'Kena practice lagi.'}`;
      $('cBtn').textContent = 'AGAIN'; $('cBest').textContent = `Best: ${save.cpr}/120`;
      setTimeout(() => { $('cBtn').onclick = () => { $('cBtn').onclick = null; cprReset(); }; }, 600);
    }
  }
  cprShow();
}
$('cBtn').addEventListener('pointerdown', e => { e.preventDefault(); cprDown(); });
$('cBtn').addEventListener('pointerup', cprUp); $('cBtn').addEventListener('pointerleave', cprUp);
addEventListener('keydown', e => { if (e.code === 'Space' && screen === 'cpr') { e.preventDefault(); if (!e.repeat) { $('cBtn').classList.add('dn'); cprDown(); } } });
addEventListener('keyup', e => { if (e.code === 'Space' && screen === 'cpr') { $('cBtn').classList.remove('dn'); cprUp(); } });

/* ============================================================
   ECG CHALLENGE
   ============================================================ */
let Q = null;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quizReset() { Q = null; $('qOpts').innerHTML = ''; $('qFb').textContent = ''; $('qStart').style.display = ''; $('qTitle').textContent = 'What is the rhythm?'; $('qN').textContent = '1/10'; $('qScore').textContent = 0; $('qTime').textContent = 15; $('qBest').textContent = save.quiz ? `Best: ${save.quiz}` : ''; }
$('qStart').onclick = () => { Q = { list: shuffle(Object.keys(RHYTHM_NAMES)).slice(0, 10), i: -1, score: 0, right: 0 }; $('qStart').style.display = 'none'; quizNext(); };
function quizNext() {
  Q.i++; $('qFb').textContent = ''; $('qFb').className = 'fb';
  if (Q.i >= 10) {
    if (Q.score > save.quiz) { save.quiz = Q.score; persist(); }
    $('qTitle').textContent = `${Q.right}/10 correct · ${Q.score} points`; $('qOpts').innerHTML = ''; $('qBest').textContent = `Best: ${save.quiz}`; $('qStart').style.display = ''; $('qStart').textContent = 'Play again'; Q = null; return;
  }
  Q.key = Q.list[Q.i]; Q.left = 15; Q.locked = false;
  const opts = shuffle([Q.key].concat(shuffle(Object.keys(RHYTHM_NAMES).filter(k => k !== Q.key)).slice(0, 3)));
  $('qOpts').innerHTML = opts.map(k => `<button data-k="${k}">${RHYTHM_NAMES[k]}</button>`).join('');
  $('qN').textContent = `${Q.i + 1}/10`; $('qScore').textContent = Q.score;
}
function quizAnswer(k) {
  if (!Q || Q.locked) return; Q.locked = true; const ok = k === Q.key;
  if (ok) { Q.right++; Q.score += 100 + Math.ceil(Q.left) * 10; tone(880, 0.15, 'triangle', 0.06); } else tone(160, 0.3, 'sawtooth', 0.05);
  $('qFb').className = 'fb ' + (ok ? 'good' : 'bad');
  $('qFb').textContent = (ok ? 'Betul! ' : k ? 'Salah. ' : 'Masa tamat. ') + RHYTHM_NAMES[Q.key] + ' — ' + QUIZ_TIPS[Q.key];
  $('qScore').textContent = Q.score; const me = Q; setTimeout(() => { if (Q === me && screen === 'quiz') quizNext(); }, ok ? 1500 : 3200);
}
$('qOpts').onclick = e => { const b = e.target.closest('[data-k]'); if (b) quizAnswer(b.dataset.k); };

/* ============================================================
   DISASTER MODE — mass-casualty triage (START)
   ============================================================ */
let M = null;
const pick = a => a[Math.floor(Math.random() * a.length)];
const TAGS = { red: ['MERAH', 'Immediate'], yellow: ['KUNING', 'Delayed'], green: ['HIJAU', 'Minor'], dead: ['PUTIH', 'Deceased'] };
function mciReset() {
  M = null; $('mBody').innerHTML = `<p>${pick(MCI.scenes)}</p>
    <div class="howto"><b>START triage — 10 seconds per casualty</b><ul>
    <li><b>Walking?</b> → <span class="tg green">HIJAU</span></li>
    <li><b>Not breathing</b> even after opening the airway → <span class="tg dead">PUTIH</span>. Starts breathing → <span class="tg red">MERAH</span></li>
    <li><b>RR over 30</b>, or <b>no radial pulse / CRT over 2 s</b>, or <b>cannot follow commands</b> → <span class="tg red">MERAH</span></li>
    <li>Everything else → <span class="tg yellow">KUNING</span></li></ul>
    Under-triage is dangerous and costs the most. If the ambulance bay backs up, you lose points. Then three command decisions.</div>
    <p class="best">${save.mci ? 'Best: ' + save.mci : ''}</p><div class="row"><button class="btn ghost" data-go="home">Back</button><button class="btn go" id="mStart">Aktifkan pelan bencana</button></div>`;
  $('mStart').onclick = () => { M = { n: 16, done: 0, arrived: 3, arr: 0, score: 0, ok: 0, under: 0, over: 0, miss: [], phase: 'triage', lock: false }; tone(660, 0.5, 'sawtooth', 0.05, 990); mciNext(); };
}
function genCas() {
  const r = Math.random(), cat = r < 0.3 ? 'red' : r < 0.55 ? 'yellow' : r < 0.85 ? 'green' : 'dead', rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const c = { cat, d: pick(MCI[cat]), walk: 'No', rr: rnd(14, 26) + '/min', perf: 'Radial pulse present, CRT 1 s', ment: 'Follows commands', why: '' };
  if (cat === 'green') { c.walk = 'Yes'; c.why = 'Walking → Hijau, however dramatic it looks.'; }
  else if (cat === 'dead') { c.rr = 'Not breathing — still none after opening the airway'; c.perf = 'No pulse'; c.ment = 'Unresponsive'; c.why = 'No breathing after airway opening → Putih. Move on.'; }
  else if (cat === 'yellow') c.why = 'Cannot walk, but RR under 30, good perfusion, follows commands → Kuning.';
  else {
    const v = rnd(0, 3);
    if (v === 0) { c.rr = 'Not breathing → starts breathing after opening the airway'; c.ment = 'Unresponsive'; c.why = 'Breathes only after airway opening → Merah.'; }
    if (v === 1) { c.rr = rnd(32, 44) + '/min'; c.why = 'RR over 30 → Merah.'; }
    if (v === 2) { c.perf = 'No radial pulse, CRT 4 s'; c.why = 'No radial pulse / CRT over 2 s → Merah.'; }
    if (v === 3) { c.ment = 'Does NOT follow commands'; c.why = 'Cannot follow simple commands → Merah.'; }
  }
  return c;
}
function mciNext() {
  if (M.done >= M.n) return mciCommand(0);
  if (M.arrived <= M.done) M.arrived = M.done + 1;
  M.cur = genCas(); M.lock = false; M.max = M.left = Math.max(6, 10 - M.done * 0.25);
  const c = M.cur, row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  $('mBody').innerHTML = `<div class="cstats"><div><small>CASUALTY</small><b>${M.done + 1}/${M.n}</b></div><div><small>WAITING AT BAY</small><b id="mQ">0</b></div><div><small>SCORE</small><b>${M.score}</b></div></div>
    <div class="cas"><p class="cd">${c.d}</p><table>${row('Walking', c.walk)}${row('Breathing', c.rr)}${row('Perfusion', c.perf)}${row('Mental status', c.ment)}</table><div class="pt" id="mBar"></div></div>
    <div class="tags">${Object.keys(TAGS).map(k => `<button class="tg ${k}" data-tag="${k}"><b>${TAGS[k][0]}</b><small>${TAGS[k][1]}</small></button>`).join('')}</div><p id="mFb" class="fb"></p>`;
}
function mciPick(tag) {
  if (!M || M.lock || M.phase !== 'triage') return; M.lock = true; const c = M.cur, fb = $('mFb'); let good = tag === c.cat;
  if (good) { M.ok++; M.score += 100 + Math.round(M.left * 10); tone(880, 0.1, 'triangle', 0.06); fb.className = 'fb good'; fb.textContent = 'Betul. ' + c.why; }
  else {
    const rk = { dead: 3, green: 0, yellow: 1, red: 2 }, under = !tag || (c.cat !== 'dead' && (tag === 'dead' || rk[tag] < rk[c.cat]));
    if (under) { M.under++; M.score -= 100; } else { M.over++; M.score -= 30; }
    M.miss.push(`${c.d} — you: ${tag ? TAGS[tag][0] : 'no tag'}, correct: ${TAGS[c.cat][0]}. ${c.why}`);
    tone(160, 0.3, 'sawtooth', 0.05); fb.className = 'fb bad'; fb.textContent = (tag ? (under ? 'Under-triage! ' : 'Over-triage. ') : 'Too slow — no tag. ') + c.why;
  }
  M.done++; const me = M; setTimeout(() => { if (M === me && screen === 'mci') mciNext(); }, good ? 700 : 2400);
}
function mciCommand(i) {
  M.phase = 'cmd';
  if (!M.cmd) M.cmd = shuffle(MCI.command.slice()).slice(0, 3);
  if (i >= 3) return mciEnd();
  const q = M.cmd[i], opts = shuffle(q.a.map((l, k) => ({ l, ok: k === 0 })));
  $('mBody').innerHTML = `<div class="cstats"><div><small>INCIDENT COMMAND</small><b>${i + 1}/3</b></div><div><small>SCORE</small><b>${M.score}</b></div></div><div class="cas"><p class="cd">${q.q}</p></div>
    <div class="opts col">${opts.map((o, k) => `<button data-cmd="${k}">${o.l}</button>`).join('')}</div><p id="mFb" class="fb"></p>`;
  M.cmdPick = k => { if (M.lock2) return; M.lock2 = true; const ok = opts[k].ok; if (ok) M.score += 150; tone(ok ? 880 : 160, 0.2, ok ? 'triangle' : 'sawtooth', 0.05);
    $('mFb').className = 'fb ' + (ok ? 'good' : 'bad'); $('mFb').textContent = (ok ? 'Betul. ' : 'Not the best call. ') + q.fb; const me = M; setTimeout(() => { if (M === me && screen === 'mci') { M.lock2 = false; mciCommand(i + 1); } }, ok ? 1400 : 3000); };
}
function mciEnd() {
  M.phase = 'end'; if (M.score > (save.mci || 0)) { save.mci = M.score; persist(); }
  const acc = Math.round(M.ok / M.n * 100), stat = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  $('mBody').innerHTML = `<h3>${acc >= 90 && !M.under ? 'Komander bencana sejati!' : acc >= 70 ? 'Bagus — bencana terkawal.' : 'Kelam-kabut. Ulang kaji START.'}</h3>
    <div class="dstats">${stat('SCORE', M.score)}${stat('ACCURACY', acc + '%')}${stat('UNDER-TRIAGE', M.under)}${stat('OVER-TRIAGE', M.over)}${stat('BEST', save.mci || 0)}</div>
    ${M.miss.length ? '<h3>Review</h3><ul class="teach">' + M.miss.map(m => `<li>${m}</li>`).join('') + '</ul>' : ''}
    <h3>Teaching points</h3><ul class="teach"><li>START: walking → breathing → perfusion → mental status. About 30 seconds per casualty, no treatment except opening the airway and stopping major bleeding.</li><li>Under-triage kills; some over-triage is acceptable. Triage is repeated as patients change.</li><li>Tag colours follow this game's scheme (white for deceased; many systems use black). Use your hospital's disaster plan.</li></ul>
    <div class="row"><button class="btn ghost" data-go="home">Back</button><button class="btn go" id="mAgain">Play again</button></div>`;
  $('mAgain').onclick = mciReset;
}
$('mBody').addEventListener('click', e => {
  const t = e.target.closest('[data-tag]'); if (t) return mciPick(t.dataset.tag);
  const c = e.target.closest('[data-cmd]'); if (c && M && M.cmdPick) M.cmdPick(+c.dataset.cmd);
});
function mciTick(dt) {
  if (!M || M.phase !== 'triage') return;
  if (M.arrived < M.n) { M.arr += dt; if (M.arr > 4.5) { M.arr = 0; M.arrived++; if (M.arrived - M.done > 6) { M.score -= 25; tone(300, 0.15, 'square', 0.04); } } }
  const q = $('mQ'); if (q) { const w = Math.max(0, M.arrived - M.done - 1); q.textContent = w; q.style.color = w >= 5 ? 'var(--red)' : ''; }
  if (M.lock) return;
  M.left -= dt; const b = $('mBar'); if (b) b.style.width = clamp(M.left / M.max * 100, 0, 100) + '%';
  if (M.left <= 0) mciPick(null);
}

/* ---------- main loop ---------- */
const gameMon = new Monitor($('mon'), monState);
const quizMon = new Monitor($('qmon'), () => ({ on: !!Q, ecg: Q && Q.key, rows: 1, beep: false }));
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (screen === 'game') { tick(dt); gameMon.frame(dt); }
  if (screen === 'mci') mciTick(dt);
  if (screen === 'quiz') { quizMon.frame(dt); if (Q && !Q.locked) { Q.left -= dt; $('qTime').textContent = Math.max(0, Math.ceil(Q.left)); if (Q.left <= 0) quizAnswer(null); } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
renderHome();
