// HO assessment: PIN-gated, timed, simulated patients managed in real time, marked from the action record.
// Depends on game.js helpers ($, go, tone, mmss, shuffle, clamp, Monitor, sceneSVG, TEAM, screen).
'use strict';
const XKEY = 'codeblue.exam.v2', XLOG = 'codeblue.examlog.v2';
const SIM_SCALE = SIM_MIN * 60 / STATION_SECS, VIVA_SECS = 90, ACT_MS = 2500;
let E = null, X = null, xRec = null, xUnlocked = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xStore = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const actOf = (st, id) => st.acts.find(a => a[0] === id);
const stMax = st => st.kind === 'triage' ? st.cases.length : st.acts.reduce((a, x) => a + (x[4].p || 0), 0) + st.vivas.reduce((a, v) => a + v.max, 0) + 5;   // +2 disposition, +3 outcome
const EXAM_TOTAL = EXAM.reduce((a, s) => a + stMax(s), 0);
const xSave = () => xStore.set(XKEY, E);
const xBar = extra => `<div class="xbar"><div><small>CANDIDATE</small><b>${esc(E.name)}</b></div><div><small>STATION</small><b>${E.si + 1}/${EXAM.length}</b></div>${extra || ''}<div><small>TIME LEFT</small><b id="xClock">--:--</b></div></div>`;

/* ---------- access gate and start screen ---------- */
function examHome() {
  const saved = xStore.get(XKEY);
  if (saved && !saved.done) { E = saved; E.flags.reload++; xUnlocked = true; return examResume(); }
  E = null; X = null; examGuard(false); $('xWater').textContent = '';
  if (!xUnlocked) return examGate();
  $('xBody').innerHTML = `
    <p>A timed clinical assessment for House Officers. You will manage <b>${EXAM.length} patients</b> in Zon Merah and at the triage counter, one after another. Total time <b>${EXAM_MIN} minutes</b>.</p>
    <div class="howto"><b>How it works</b><ul>
      <li>Each patient is live: the clock runs, the monitor shows real-time vital signs, and the patient improves or deteriorates according to what you do and how fast you do it.</li>
      <li>Give orders from the four tabs: <b>Assess · Investigate · Treat · Call &amp; plan</b>. Do what you would really do, in the order you would really do it. Not every button is a good idea.</li>
      <li>You are marked on the right actions, on time. Dangerous actions are recorded as <b>critical errors</b>.</li>
      <li>Your MO or specialist will ask you questions during the case. Type your answer, or use the microphone where your browser supports it.</li>
      <li>When you have done all you can, hand the patient over and choose the disposition. You cannot go back to a patient.</li>
      <li>Copying, printing and leaving this window are blocked or logged, and your name is watermarked on every screen.</li></ul></div>
    <label class="xl">Full name<input id="xName" autocomplete="off" maxlength="60" placeholder="Dr …"></label>
    <label class="xl">Date of posting<input id="xGroup" autocomplete="off" maxlength="40" placeholder="e.g. Jan–Jun 2026"></label>
    <label class="chk xd"><input type="checkbox" id="xAgree"> I will work on my own and will not copy, photograph or share these cases.</label>
    <p id="xErr" class="fb bad"></p>
    <div class="row"><button class="btn ghost" id="xAssessor">Assessor</button><button class="btn ghost" data-go="home">Back</button><button class="btn go" id="xStart">Start assessment</button></div>`;
  $('xStart').onclick = () => {
    const name = $('xName').value.trim();
    if (name.length < 3) return $('xErr').textContent = 'Please enter your full name.';
    if (!$('xAgree').checked) return $('xErr').textContent = 'Please tick the declaration.';
    E = { name, group: $('xGroup').value.trim(), t0: Date.now(), si: 0, phase: 'brief', rec: [], adj: {}, flags: { away: 0, shot: 0, copy: 0, reload: 0 }, done: false, lang: 'en-US' };
    xSave(); examResume();
  };
  $('xAssessor').onclick = examAssessor;
}
function examGate() {
  $('xBody').innerHTML = `<h3>Restricted</h3><p>This assessment is for invited candidates only. Enter the access PIN given by your assessor.</p>
    <label class="xl">Access PIN<input id="xGate" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label><p id="xErr" class="fb bad"></p>
    <div class="row"><button class="btn ghost" id="xAssessor">Assessor</button><button class="btn ghost" data-go="home">Back</button><button class="btn go" id="xGateGo">Enter</button></div>`;
  const tryPin = () => { if ($('xGate').value.trim() !== EXAM_ACCESS) { $('xGate').value = ''; return $('xErr').textContent = 'Wrong PIN.'; } xUnlocked = true; examHome(); };
  $('xGateGo').onclick = tryPin; $('xGate').onkeydown = e => { if (e.key === 'Enter') tryPin(); };
  $('xAssessor').onclick = examAssessor;
}
function examResume() {
  examGuard(true); X = null;
  $('xWater').textContent = Array(60).fill(`${E.name} · ${new Date(E.t0).toLocaleString()}`).join('     ');
  if (E.phase === 'sim') return xSim();
  if (E.phase === 'hand') { xSim(); return xHandover(); }
  if (E.phase === 'triage') return xTriage();
  xBrief();
}

/* ---------- station briefing ---------- */
function xBrief() {
  const st = EXAM[E.si], tri = st.kind === 'triage';
  $('xBody').innerHTML = `${xBar()}
    <div class="cas new"><small class="xst">STATION ${E.si + 1} · ${st.title.toUpperCase()}</small><p class="xstem">${st.stem}</p></div>
    <p class="note">${tri ? 'The first patient arrives when you press start.' : 'The patient clock starts when you press start. You are the first doctor at the bedside; SN Aishah and the team will carry out your orders.'}</p>
    <div class="row"><button class="btn go" id="xGo">${tri ? 'Open the counter →' : 'See the patient →'}</button></div>`;
  $('xGo').onclick = () => {
    if (tri) { E.rec[E.si] = { id: st.id, order: shuffle(st.cases.map((_, i) => i)), ans: [] }; E.phase = 'triage'; xSave(); xTriage(); }
    else { E.rec[E.si] = { id: st.id, acts: {}, order: [], vivas: {}, plan: null, c: st.c0, c0: st.c0, t: 0, arrested: false }; E.phase = 'sim'; xSave(); xSim(); }
  };
  scrollTo(0, 0); examClock();
}

/* ---------- live patient ---------- */
const XTABS = [['A', 'Assess'], ['I', 'Investigate'], ['T', 'Treat'], ['C', 'Call & plan']];
function xSim() {
  const st = EXAM[E.si], r = E.rec[E.si];
  X = { st, r, tab: 'A', busy: {}, paused: false, vq: [], handing: false, dm: 1, acc: 0, sv: 0, said: {}, viva: null };
  r.order.forEach(id => { const o = actOf(st, id)[4]; if (o.d) X.dm *= o.d; });
  $('xBody').innerHTML = `${xBar('<div><small>PATIENT CLOCK</small><b id="xSimClock">00:00</b></div>')}
    <div class="grid">
      <div class="col">
        <div class="monitor"><div class="mwrap"><canvas id="xMon"></canvas><div id="xNoSig" class="nosig">NO MONITOR<br><small>not attached</small></div></div>
          <div class="vitals"><div class="v g"><small>HR</small><b id="xHR">--</b></div><div class="v c"><small>SpO₂</small><b id="xSp">--</b></div><div class="v w"><small>NIBP</small><b id="xBP">--/--</b></div><div class="v y"><small>RR</small><b id="xRR">--</b></div></div></div>
        <div class="xmini"><span>Temp <b id="xT">--</b></span><span>GCS <b id="xG">--</b></span><span id="xStat"></span></div>
        <div class="cas"><small class="xst">STATION ${E.si + 1} · ${st.title.toUpperCase()}</small><p class="xstem">${st.stem}</p></div>
      </div>
      <div class="col"><div class="scene" id="xScene">${sceneSVG().replace(/id="/g, 'id="x_').replace('CODE CLOCK', 'MASA')}</div><div class="xres" id="xRes"></div><div class="log" id="xLog"></div></div>
    </div>
    <div class="actions"><div class="tabs" id="xTabs"></div><div class="panel" id="xPanel"></div></div>
    <div class="row"><button class="btn go" id="xHand">Hand over patient →</button></div>
    <div id="xViva" class="xviva"></div>`;
  X.mon = new Monitor($('xMon'), () => ({ on: X && r.acts.mon != null && !X.busy.mon, ecg: st.ecg, hr: xVit().hr, pulse: true, weak: r.c < 40, beep: true }));
  $('xTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { X.tab = b.dataset.tab; xPanel(); } };
  $('xPanel').onclick = e => { const b = e.target.closest('[data-x]'); if (b) xDo(b.dataset.x); };
  $('xHand').onclick = () => { if (!$('xHand').dataset.sure) { $('xHand').dataset.sure = 1; $('xHand').textContent = 'Press again to hand over — you cannot return'; setTimeout(() => { const h = $('xHand'); if (h) { delete h.dataset.sure; h.textContent = 'Hand over patient →'; } }, 4000); return; } xHandover(); };
  xSay('SN', r.order.length ? 'Doktor, the patient is still waiting for you.' : 'Doktor! New patient in Zon Merah. What do you want us to do?', 'info');
  $('xRes').onclick = e => { const b = e.target.closest('[data-m]'); if (b) xLightOpen(st, b.dataset.m, r); };
  xPanel(); xResults(); xVitals(); scrollTo(0, 0); examClock();
}
function xSay(who, text, cls) {
  const L = $('xLog'); if (!L) return;
  const p = document.createElement('p'); if (cls) p.className = cls;
  p.innerHTML = `<span class="who ${who}">${who === 'YOU' ? 'YOU' : TEAM[who] || (who === 'SYS' ? 'RESULT' : who)}</span>${text}`;
  L.appendChild(p); L.scrollTop = L.scrollHeight;
  speak(who === 'SYS' ? 'MO' : who, text);
}
function xResults() {
  const { st, r } = X, ids = r.order.filter(id => actOf(st, id)[4].m && !X.busy[id]);
  $('xRes').innerHTML = ids.length ? '<small>RESULTS · tap to view</small>' + ids.map(id => `<button class="btn sm" data-m="${id}">${actOf(st, id)[2]}</button>`).join('') : '<small>RESULTS · nothing back yet</small>';
}
function xPanel() {
  const { st, r } = X;
  $('xTabs').innerHTML = XTABS.map(t => `<button data-tab="${t[0]}" class="${X.tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('');
  $('xPanel').innerHTML = st.acts.filter(a => a[1] === X.tab).map(a => { const done = r.acts[a[0]] != null, busy = X.busy[a[0]]; return `<button class="act ${done && !busy ? 'on' : ''} ${busy ? 'busy' : ''}" data-x="${a[0]}" ${done ? 'disabled' : ''}><b>${a[2]}</b><span>${a[3]}</span><i class="pg"></i></button>`; }).join('');
}
function xDo(id) {
  const { st, r } = X, a = actOf(st, id), o = a[4];
  if (X.paused || r.acts[id] != null) return;
  if (o.iv && (r.acts.iv == null || X.busy.iv)) return xSay('SN', 'No IV access yet, doktor.', 'bad');
  if (o.need && (r.acts[o.need] == null || X.busy[o.need])) return xSay('SN', o.needMsg, 'bad');
  r.acts[id] = Math.round(r.t); r.order.push(id); X.busy[id] = 1; xSave();
  xSay('YOU', a[2] + (a[3] ? ` <small>(${a[3]})</small>` : '')); tone(700, 0.05, 'sine', 0.04); xPanel();
  const me = X;
  setTimeout(() => {
    if (X !== me) return;
    delete X.busy[id];
    if (o.e) r.c = clamp(r.c + o.e, 0, 100);
    if (o.d) X.dm *= o.d;
    if (o.r) xSay('SYS', o.r, o.e < 0 ? 'bad' : 'info'); else xSay('SN', `${a[2]} — done, doktor.`, 'good');
    st.vivas.forEach((v, k) => { if (v.on === id && !r.vivas[k]) X.vq.push(k); });
    if (o.m) { xResults(); if (!X.vq.length && X.viva == null) xLightOpen(st, id, r); }
    xPanel(); xVitals(); xSave(); xNextViva();
  }, ACT_MS);
}
function xVit() {
  const { st, r } = X, f = r.c / 100, j = Math.sin(r.t / 9), v = {};
  for (const k in st.bad) v[k] = st.bad[k] + (st.good[k] - st.bad[k]) * f;
  return { hr: Math.round(v.hr + j * 2), sbp: Math.round(v.sbp + j * 2), dbp: Math.round(v.dbp - j), rr: Math.round(v.rr), spo2: Math.min(100, Math.round(v.spo2)), t: v.t.toFixed(1), gcs: Math.round(v.gcs) };
}
function xVitals() {
  if (!X || !$('xHR')) return;
  const { r } = X, v = xVit(), on = r.acts.mon != null && !X.busy.mon;
  $('xNoSig').style.display = on ? 'none' : '';
  $('xHR').textContent = on ? v.hr : '--'; $('xSp').textContent = on ? v.spo2 : '--'; $('xBP').textContent = on ? `${v.sbp}/${v.dbp}` : '--/--'; $('xRR').textContent = on ? v.rr : '--';
  $('xT').textContent = on ? v.t + ' °C' : '--'; $('xG').textContent = on ? v.gcs + '/15' : '--';
  document.querySelectorAll('#exam .v').forEach(el => el.classList.toggle('alarm', on && r.c < 30));
  const s = $('xStat'); s.textContent = r.c >= 75 ? 'Looks better' : r.c >= 50 ? 'Unwell' : r.c >= 30 ? 'Deteriorating' : 'PERI-ARREST'; s.className = r.c >= 75 ? 'good' : r.c >= 50 ? '' : 'bad';
  $('xSimClock').textContent = mmss(r.t); const w = $('x_wallClock'); if (w) w.textContent = mmss(r.t);
}
function xTick(dt) {
  if (X.tri) return xTriTick();
  if (X.mon) X.mon.frame(dt);
  if (X.paused) return;
  const { st, r } = X, ds = dt * SIM_SCALE;
  r.t += ds; r.c = clamp(r.c - st.drift * X.dm * ds / 60, 0, 100);
  if (r.c < 30 && !X.said.low) { X.said.low = 1; xSay('SN', 'Doktor! The patient is getting worse — look at the monitor!', 'bad'); tone(980, 0.3, 'square', 0.05); }
  if (r.c >= 75 && !X.said.hi) { X.said.hi = 1; xSay('SN', 'The patient looks better now, doktor.', 'good'); }
  if (r.t > SIM_MIN * 45 && !X.said.late) { X.said.late = 1; xSay('MO', 'The receiving team is on the way. Finish what you need and hand over.', 'info'); }
  X.acc += dt; if (X.acc > 0.5) { X.acc = 0; xVitals(); if (++X.sv % 10 === 0) xSave(); }
  if (r.c <= 0) { r.arrested = true; xSay('SYS', 'The patient has ARRESTED. The resuscitation team takes over.', 'bad'); tone(300, 0.8, 'sawtooth', 0.06); return xHandover(); }
  if (r.t >= SIM_MIN * 60) xHandover();
}

/* ---------- questions from the senior (typed or spoken) ---------- */
function xNextViva() {
  if (!X || X.viva != null) return;
  if (!X.vq.length) { if (X.handing) return xPlan(); X.paused = false; return; }
  const k = X.vq.shift(), v = X.st.vivas[k], SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  speak('MO', v.q); X.viva = k; X.paused = true; X.vEnd = Date.now() + (v.secs || VIVA_SECS) * 1000; xLightClose(); const vm = v.show ? xMediaOf(X.st, v.show, X.r) : null; tone(1200, 0.12, 'sine', 0.05);
  $('xViva').classList.add('on');
  $('xViva').innerHTML = `<div class="xvbox"><small class="xst">QUESTION FROM YOUR SENIOR · the patient clock is paused · <b id="xVT">${mmss(v.secs || VIVA_SECS)}</b></small>
    <p class="xq">${v.q} <small>[${v.max} marks]</small></p>${vm ? `<div class="xvm ${vm.k}" data-m="${v.show}" title="Tap to enlarge">${vm.html}<small>Tap to enlarge</small></div>` : ''}
    <textarea id="xText" rows="5" placeholder="Answer in point form…" spellcheck="false" autocomplete="off"></textarea>
    <div class="xvoice">${SR ? `<button class="btn sm" id="xMic">● Voice answer</button><button class="btn sm ghost" id="xLang">${E.lang === 'ms-MY' ? 'BM' : 'EN'}</button>` : ''}<span id="xMicMsg">${SR ? 'Speak clearly; check the text before you answer.' : 'Voice input is not available in this browser — please type.'}</span></div>
    <div class="row"><button class="btn go" id="xVGo">Answer →</button></div></div>`;
  $('xVGo').onclick = xVivaDone; xMediaInit($('xViva')); if (!vm) $('xText').focus();
  if (vm) $('xViva').querySelector('.xvm').onclick = () => xLightOpen(X.st, v.show, X.r);
  if ($('xMic')) { $('xMic').onclick = examMic; $('xLang').onclick = () => { E.lang = E.lang === 'ms-MY' ? 'en-US' : 'ms-MY'; $('xLang').textContent = E.lang === 'ms-MY' ? 'BM' : 'EN'; examMicStop(); }; }
}
function xVivaDone() {
  if (!X || X.viva == null) return;
  examMicStop();
  X.r.vivas[X.viva] = { v: $('xText').value.trim(), at: Math.round(X.r.t) }; X.viva = null;
  $('xViva').classList.remove('on'); $('xViva').innerHTML = ''; xSave(); xNextViva();
}
function xHandover() {
  if (!X || X.handing) return;
  E.phase = 'hand'; X.handing = true; X.paused = true; xSave();
  X.st.vivas.forEach((v, k) => { if (!X.r.vivas[k] && !X.vq.includes(k) && X.viva !== k) X.vq.push(k); });
  xNextViva();
}
function xPlan() {
  const { st, r } = X;
  if (r.arrested) return xStationEnd();
  const idx = shuffle(st.plan.map((_, i) => i));
  $('xBody').innerHTML = `${xBar()}<div class="cas"><small class="xst">STATION ${E.si + 1} · HANDOVER</small><p class="xstem">${st.stem}</p></div>
    <p class="xq">Where does this patient go now? <small>[2 marks]</small></p>
    <div class="xopts">${idx.map(i => `<label><input type="radio" name="xo" value="${i}"><span>${st.plan[i][0]}</span></label>`).join('')}</div>
    <p id="xErr" class="fb bad"></p><div class="row"><button class="btn go" id="xGo">Confirm handover →</button></div>`;
  $('xGo').onclick = () => { const s = document.querySelector('[name=xo]:checked'); if (!s) return $('xErr').textContent = 'Choose a disposition.'; r.plan = +s.value; xStationEnd(); };
  scrollTo(0, 0); examClock();
}
function xStationEnd() {
  xLightClose(); X = null; E.si++; E.phase = 'brief';
  if (E.si >= EXAM.length) return examFinish();
  xSave(); xBrief();
}

/* ---------- triage counter ---------- */
function xTriage() {
  const st = EXAM[E.si], r = E.rec[E.si], pos = r.ans.length;
  if (pos >= r.order.length) return xStationEnd();
  X = { tri: true, st, r, end: Date.now() + st.secs * 1000 };
  $('xBody').innerHTML = `${xBar(`<div><small>PATIENT</small><b>${pos + 1}/${r.order.length}</b></div>`)}
    <div class="cas new"><small class="xst">TRIAGE COUNTER · DECIDE IN <b id="xTri">${st.secs}</b> s</small><p class="xstem xbig">${st.cases[r.order[pos]][0]}</p><div class="bar"><i id="xTriBar" style="width:100%"></i></div></div>
    <div class="tags t3">${[['red', 'ZON MERAH', 'Critical'], ['yellow', 'ZON KUNING', 'Semi-critical'], ['green', 'ZON HIJAU', 'Non-critical']].map(t => `<button class="tg ${t[0]}" data-x="${t[0]}"><b>${t[1]}</b><small>${t[2]}</small></button>`).join('')}</div>`;
  $('xBody').querySelector('.tags').onclick = e => { const b = e.target.closest('[data-x]'); if (b) xTriPick(b.dataset.x); };
  examClock();
}
function xTriPick(tag) { X.r.ans.push(tag); xSave(); tone(tag ? 700 : 220, 0.08, 'sine', 0.04); xTriage(); }
function xTriTick() { const left = (X.end - Date.now()) / 1000; if (left <= 0) return xTriPick(null); const t = $('xTri'); if (t) { t.textContent = Math.ceil(left); $('xTriBar').style.width = (left / X.st.secs * 100) + '%'; } }

/* ---------- clocks ---------- */
function examFinish(timeout) {
  examMicStop(); xLightClose(); X = null; E.done = true; E.timeout = !!timeout; E.secs = Math.min(EXAM_MIN * 60, Math.round((Date.now() - E.t0) / 1000));
  const log = xStore.get(XLOG) || []; log.push(E); xStore.set(XLOG, log.slice(-40)); xStore.del(XKEY);
  examGuard(false); examResult(E);
}
function examClock() {
  if (!E || E.done) return;
  const left = EXAM_MIN * 60 - (Date.now() - E.t0) / 1000, c = $('xClock');
  if (left <= 0) return examFinish(true);
  if (c) { c.textContent = mmss(left); c.style.color = left < 300 ? 'var(--red)' : ''; }
  if (X && X.viva != null) { const v = (X.vEnd - Date.now()) / 1000, el = $('xVT'); if (v <= 0) return xVivaDone(); if (el) { el.textContent = mmss(v); el.style.color = v < 20 ? 'var(--red)' : ''; } }
}
setInterval(() => { if (screen === 'exam') examClock(); }, 500);
let xLast = performance.now();
(function xLoop(now) { const dt = Math.min(0.1, ((now || xLast) - xLast) / 1000); xLast = now || xLast; if (screen === 'exam' && X && E && !E.done) xTick(dt); requestAnimationFrame(xLoop); })();

/* ---------- voice ---------- */
function examMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, msg = $('xMicMsg'), btn = $('xMic');
  if (xRec) return examMicStop();
  try {
    const r = new SR(); r.lang = E.lang; r.continuous = true; r.interimResults = true; const ta = $('xText'); let base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
    r.onresult = ev => { let fin = '', tmp = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript + ' ') : (tmp += ev.results[i][0].transcript)); base += fin; ta.value = base + tmp; };
    r.onerror = ev => { msg.textContent = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(ev.error) ? 'Voice input is unavailable here (microphone not permitted). Please type your answer.' : 'Voice error: ' + ev.error + '. You can keep typing.'; };
    r.onend = () => { xRec = null; if (btn.isConnected) { btn.textContent = '● Voice answer'; btn.classList.remove('rec'); } };
    r.start(); xRec = r; btn.textContent = '■ Stop'; btn.classList.add('rec'); msg.textContent = 'Listening…';
  } catch (e) { msg.textContent = 'Voice input is unavailable here. Please type your answer.'; }
}
function examMicStop() { if (xRec) { try { xRec.stop(); } catch (e) {} xRec = null; } }

/* ---------- integrity: deterrents and logging (a web page cannot stop a phone camera) ---------- */
let xGuardOn = false;
function examGuard(on) { xGuardOn = on; document.body.classList.toggle('xlock', on); if (!on) $('xCover').classList.remove('on'); }
const xFlag = k => { if (xGuardOn && E && !E.done) { E.flags[k]++; xSave(); } };
['copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach(ev => document.addEventListener(ev, e => { if (xGuardOn) { e.preventDefault(); if (ev !== 'contextmenu' && ev !== 'dragstart') xFlag('copy'); } }));
document.addEventListener('visibilitychange', () => { if (xGuardOn && document.hidden) { xFlag('away'); $('xCover').classList.add('on'); } });
addEventListener('blur', () => { if (xGuardOn) { xFlag('away'); $('xCover').classList.add('on'); } });
$('xCover').onclick = () => $('xCover').classList.remove('on');
const xShotKey = e => e.key === 'PrintScreen' || ((e.ctrlKey || e.metaKey) && ['p', 's'].includes(e.key.toLowerCase())) || (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(e.key.toLowerCase()));
['keydown', 'keyup'].forEach(ev => addEventListener(ev, e => { if (xGuardOn && xShotKey(e)) { e.preventDefault(); if (ev === 'keyup' || e.key !== 'PrintScreen') { xFlag('shot'); $('xCover').classList.add('on'); } } }, true));

/* ---------- marking (recomputed from the record, so the scheme can be corrected later) ---------- */
function markStation(st, r, adj, si) {
  const max = stMax(st), out = { title: st.title, max, got: 0, crit: [], wrong: [], lines: [], missed: [], vivas: [], seen: !!r };
  if (!r) return out;
  if (st.kind === 'triage') {
    out.tri = r.order.map((ci, p) => ({ q: st.cases[ci][0], a: st.cases[ci][1], v: r.ans[p] || null }));
    out.tri.forEach(x => { if (x.v === x.a) out.got++; else if (x.a === 'red') out.crit.push('Critical patient not sent to Zon Merah: ' + x.q); });
  } else {
    const T = id => r.acts[id];
    r.order.forEach(id => {
      const a = actOf(st, id), o = a[4], t = T(id); let m = 0; const note = [];
      const danger = (o.c || o.cOnly) && (!o.cBefore || T(o.cBefore) == null || T(o.cBefore) > t);
      if (danger) { out.crit.push(o.cOnly || o.c); note.push('DANGEROUS'); }
      if (o.w) { out.wrong.push(o.w); note.push('not indicated'); }
      if (o.p && !(danger && !o.cOnly)) {
        m = o.p;
        if (o.by && t > o.by * 60) { m = o.p / 2; note.push(`late (target ${o.by} min)`); }
        if (o.beforeOf && T(o.beforeOf) != null && T(o.beforeOf) < t) { m = 0; note.push('done after ' + actOf(st, o.beforeOf)[2]); }
      }
      out.got += m; out.lines.push({ label: a[2], t, m, p: o.p || 0, note: note.join(' · '), cls: danger ? 'd' : o.w ? 'n' : m ? 'y' : 'n' });
    });
    out.missed = st.acts.filter(a => a[4].p >= 2 && T(a[0]) == null).map(a => `${a[2]} [${a[4].p}]`);
    out.vivas = st.vivas.map((v, k) => {
      const ans = r.vivas[k] ? r.vivas[k].v : '', hits = v.rub.map(x => new RegExp(x[1], 'i').test(ans.toLowerCase())), auto = Math.min(v.max, hits.filter(Boolean).length), key = `${si}.v${k}`;
      const got = adj[key] != null ? adj[key] : auto; out.got += got; return { q: v.q, ans, hits, rub: v.rub, auto, got, max: v.max, key };
    });
    if (r.plan != null) { const p = st.plan[r.plan]; out.plan = p[0]; out.planM = p[1] === 1 ? 2 : 0; if (p[1] === -1) out.crit.push('Unsafe disposition: ' + p[0]); out.got += out.planM; }
    const d = r.c - r.c0;
    out.outM = r.arrested ? 0 : d >= 15 ? 3 : d >= 5 ? 2 : d >= -5 ? 1 : 0; out.got += out.outM;
    out.outcome = r.arrested ? 'ARRESTED' : d >= 15 ? 'Improved' : d >= -5 ? 'Unchanged' : 'Deteriorated';
    if (r.arrested) out.crit.push('Patient arrested under your care');
    out.t = r.t;
  }
  out.xkey = `${si}.x`; out.got = clamp(out.got + (adj[out.xkey] || 0), 0, max);
  return out;
}
function markAll(A) {
  const per = EXAM.map((st, si) => markStation(st, A.rec[si], A.adj || {}, si)), crit = per.flatMap(p => p.crit), got = per.reduce((a, p) => a + p.got, 0);
  const pct = Math.round(got / EXAM_TOTAL * 100);
  return { per, crit, got, pct, band: pct >= 75 && !crit.length ? 'Cemerlang · Distinction' : pct >= 55 && crit.length <= 2 ? 'Lulus · Pass' : pct >= 55 ? 'Borderline · too many critical errors' : 'Perlu ulang · Needs remediation' };
}
const xRef = A => { let h = 5381; for (const c of A.name + A.t0 + JSON.stringify(A.rec)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36).toUpperCase().padStart(6, '0').slice(-6); };
const xFlags = A => `left window ${A.flags.away}×, screenshot/print keys ${A.flags.shot}×, copy/paste ${A.flags.copy}×, reloads ${A.flags.reload}×`;
function xSummary(A) {
  const m = markAll(A);
  return `CODE BLUE — HO ASSESSMENT\nName: ${A.name}${A.group ? '\nDate of posting: ' + A.group : ''}\nDate: ${new Date(A.t0).toLocaleString()}\nTime used: ${mmss(A.secs)} of ${EXAM_MIN}:00${A.timeout ? ' (timed out)' : ''}\nMarks: ${m.got}/${EXAM_TOTAL} (${m.pct}%) — ${m.band}\n`
    + m.per.map(p => `  ${p.title}: ${p.got}/${p.max}${p.outcome ? ' — patient ' + p.outcome.toLowerCase() : ''}${p.seen ? '' : ' — not reached'}`).join('\n') + `\nCritical errors: ${m.crit.length}\nIntegrity: ${xFlags(A)}\nRef: ${xRef(A)}`;
}
async function xCopy(A) { try { await navigator.clipboard.writeText(xSummary(A)); $('xErr').className = 'fb good'; $('xErr').textContent = 'Summary copied.'; } catch (e) { $('xErr').className = 'fb'; $('xErr').innerHTML = `<textarea rows="12" readonly>${esc(xSummary(A))}</textarea>`; } }

/* ---------- candidate result (no marking scheme shown) ---------- */
function examResult(A) {
  const m = markAll(A), stat = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  $('xWater').textContent = '';
  $('xBody').innerHTML = `<h3>Assessment submitted${A.timeout ? ' — time expired' : ''}</h3>
    <div class="dstats">${stat('CANDIDATE', esc(A.name))}${stat('MARKS', m.got + '/' + EXAM_TOTAL)}${stat('PERCENT', m.pct + '%')}${stat('TIME USED', mmss(A.secs))}${stat('CRITICAL ERRORS', m.crit.length)}${stat('REF', xRef(A))}</div>
    <p class="xband">${m.band}</p>
    <table class="xtab"><tr><th>Station</th><th>Patient</th><th>Marks</th></tr>${m.per.map(p => `<tr><td>${p.title}</td><td>${p.seen ? p.outcome || '—' : 'Not reached'}</td><td>${p.got}/${p.max}</td></tr>`).join('')}</table>
    <p class="note">Spoken and written answers are marked automatically against key points and will be reviewed by your assessor, who may adjust the marks. The marking scheme is not shown here. Show this screen to your assessor or send them the summary.</p>
    <p id="xErr" class="fb"></p>
    <div class="row"><button class="btn ghost" id="xAssessor">Assessor</button><button class="btn ghost" id="xCopy">Copy summary</button><button class="btn go" data-go="home">Finish</button></div>`;
  $('xCopy').onclick = () => xCopy(A);
  $('xAssessor').onclick = examAssessor;
  scrollTo(0, 0);
}

/* ---------- assessor: PIN, attempts on this device, full marking sheet with adjustable marks ---------- */
function examAssessor() {
  $('xBody').innerHTML = `<h3>Assessor access</h3><label class="xl">Assessor PIN<input id="xPinBox" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label><p id="xErr" class="fb bad"></p>
    <div class="row"><button class="btn ghost" id="xBack">Back</button><button class="btn go" id="xPinGo">Open</button></div>`;
  $('xBack').onclick = examHome;
  $('xPinGo').onclick = () => { if ($('xPinBox').value !== EXAM_PIN) return $('xErr').textContent = 'Wrong PIN.'; examList(); };
}
function examList() {
  const log = xStore.get(XLOG) || [];
  $('xBody').innerHTML = `<h3>Attempts saved on this device</h3><p class="note">Candidate access PIN: <b>${EXAM_ACCESS}</b> · change both PINs at the top of exam-data.js.</p>${log.length ? `<table class="xtab"><tr><th>Name</th><th>Date</th><th>Marks</th><th>Critical</th><th>Flags</th><th></th></tr>${log.map((A, i) => { const m = markAll(A); return `<tr><td>${esc(A.name)}</td><td>${new Date(A.t0).toLocaleString()}</td><td>${m.got}/${EXAM_TOTAL} (${m.pct}%)</td><td>${m.crit.length}</td><td>${A.flags.away + A.flags.shot + A.flags.copy + A.flags.reload}</td><td><button class="btn sm" data-open="${i}">Open</button></td></tr>`; }).reverse().join('')}</table>` : '<p class="note">No attempts yet. Attempts are stored only in this browser, on this device.</p>'}
    <div class="row"><button class="btn ghost" id="xBack">Back</button></div>`;
  $('xBack').onclick = examHome;
  $('xBody').querySelectorAll('[data-open]').forEach(b => b.onclick = () => examSheet(+b.dataset.open));
}
function examSheet(li) {
  const log = xStore.get(XLOG) || [], A = log[li]; A.adj = A.adj || {};
  const adjBox = (key, val, max, min) => `<input type="number" min="${min || 0}" max="${max}" step="0.5" data-adj="${key}" value="${val}">`;
  const draw = () => {
    const m = markAll(A); let h = `<h3>${esc(A.name)}${A.group ? ' · ' + esc(A.group) : ''} — ${m.got}/${EXAM_TOTAL} (${m.pct}%) · ${m.band}</h3>
      <p class="note">${new Date(A.t0).toLocaleString()} · time used ${mmss(A.secs)}${A.timeout ? ' (timed out)' : ''} · ${xFlags(A)} · ref ${xRef(A)}</p>`;
    if (m.crit.length) h += `<div class="xcrit"><b>Critical errors (${m.crit.length})</b><ul>${m.crit.map(c => `<li>${c}</li>`).join('')}</ul></div>`;
    m.per.forEach((p, si) => {
      h += `<h3>Station ${si + 1} · ${p.title} — ${p.got}/${p.max}</h3>`;
      if (!p.seen) return h += '<p class="note">Not reached.</p>';
      if (p.tri) return h += `<div class="xitem"><ul class="xrub one">${p.tri.map(x => `<li class="${x.v === x.a ? 'y' : x.a === 'red' ? 'd' : 'n'}">${x.v === x.a ? '✓' : '✗'} ${x.q} — answered ${x.v ? x.v.toUpperCase() : 'NOTHING (timed out)'}, correct ${x.a.toUpperCase()}</li>`).join('')}</ul></div>`;
      h += `<div class="xitem"><p class="xq">Actions, in the order given · patient ${p.outcome.toLowerCase()} · handed over at ${mmss(p.t)}</p>
        <ul class="xrub one">${p.lines.map(l => `<li class="${l.cls}"><code>${mmss(l.t)}</code> ${l.label} — ${l.m}/${l.p}${l.note ? ' · ' + l.note : ''}</li>`).join('') || '<li class="n">No actions taken.</li>'}</ul>
        ${p.missed.length ? `<p class="xmk"><b>Key actions not done:</b> ${p.missed.join(' · ')}</p>` : ''}${p.wrong.length ? `<p class="xmk"><b>Not indicated:</b> ${p.wrong.join(' · ')}</p>` : ''}
        <p class="xmk">Disposition: ${p.plan ? p.plan + ` — ${p.planM}/2` : 'none — 0/2'} · Patient outcome: ${p.outcome} — ${p.outM}/3</p></div>`;
      p.vivas.forEach(v => h += `<div class="xitem"><p class="xq">${v.q}</p><p class="xans">${v.ans ? esc(v.ans) : '<i>(no answer)</i>'}</p>
        <ul class="xrub">${v.rub.map((x, i) => `<li class="${v.hits[i] ? 'y' : 'n'}">${v.hits[i] ? '✓' : '○'} ${x[0]}</li>`).join('')}</ul>
        <p class="xmk">Auto mark ${v.auto}/${v.max} · Assessor mark ${adjBox(v.key, v.got, v.max)} / ${v.max}</p></div>`);
      h += `<p class="xmk">Assessor adjustment for this station (global rating, ±) ${adjBox(p.xkey, A.adj[p.xkey] || 0, 10, -10)}</p>`;
    });
    h += `<p id="xErr" class="fb"></p><div class="row"><button class="btn ghost" id="xBack">All attempts</button><button class="btn ghost" id="xCopy">Copy summary</button><button class="btn ghost" id="xDel">Delete attempt</button></div>`;
    $('xBody').innerHTML = h;
    $('xBack').onclick = examList; $('xCopy').onclick = () => xCopy(A);
    $('xDel').onclick = () => { if ($('xDel').dataset.sure) { log.splice(li, 1); xStore.set(XLOG, log); examList(); } else { $('xDel').dataset.sure = 1; $('xDel').textContent = 'Press again to delete'; } };
    $('xBody').querySelectorAll('[data-adj]').forEach(inp => inp.onchange = () => { A.adj[inp.dataset.adj] = clamp(parseFloat(inp.value) || 0, +inp.min, +inp.max); xStore.set(XLOG, log); const y = scrollY; draw(); scrollTo(0, y); });
  };
  draw();
}
