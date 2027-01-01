// Staff voices: pre-recorded clips (Malaysian-accent voices generated with ElevenLabs), keyed by speaker and line.
// Numbers in a line are ignored when matching, so "Shock 2 at 01:30" and "Shock 3 at 03:10" share one clip.
'use strict';
const VOX = {
  "SN|Jabatan sesak teruk hari ni, doktor — #% kapasiti. Semua orang stretched, benda jadi lambat sikit.": "sn00.mp3",
  "SN|Doktor!! Patient tak respond — NO PULSE! Code blue!": "sn01.mp3",
  "SN|Monitor belum pasang — we cannot see the rhythm.": "sn02.mp3",
  "SN|No one is compressing right now, doktor.": "sn03.mp3",
  "SN|Branula #G masuk, right antecubital. Flush okay.": "sn04.mp3",
  "SN|VBG sent to the blood gas machine.": "sn05.mp3",
  "SN|Dah dua dose amiodarone, doktor. Max.": "sn06.mp3",
  "SN|Magnesium # g given, doktor.": "sn07.mp3",
  "SN|IV midazolam # mg, fentanyl # mcg given. Patient mengantuk.": "sn08.mp3",
  "SN|Adrenaline infusion running. Heart rate naik #.": "sn09.mp3",
  "SN|Tak ada line lagi, doktor! No IV access.": "sn10.mp3",
  "SN|No change, doktor. BP masih rendah.": "sn11.mp3",
  "SN|Adenosine # mg, rapid push, flush! …pause… balik laju. Still SVT.": "sn12.mp3",
  "SN|Adenosine # mg! …flat seketika… sinus rhythm, doktor!": "sn13.mp3",
  "SN|Dua minit, doktor! Rhythm check — and tukar compressor.": "sn14.mp3",
  "SN|Doktor! Tak ada siapa buat CPR!": "sn15.mp3",
  "SN|Doktor, dah # minit lebih since last adrenaline.": "sn16.mp3",
  "SN|Doktor, EtCO₂ tiba-tiba naik #!": "sn17.mp3",
  "SN|No IV access yet, doktor.": "sn18.mp3",
  "SN|Doktor! The patient is getting worse — look at the monitor!": "sn19.mp3",
  "SN|The patient looks better now, doktor.": "sn20.mp3",
  "SN|Doktor! Patient baru masuk Zon Merah. Vital signs tak cantik.": "sn21.mp3",
  "SN|Doktor! Patient collapse — tak respond, tak bernafas!": "sn22.mp3",
  "SN|Doktor, the patient is still waiting for you.": "sn23.mp3",
  "SN|Doktor! New patient in Zon Merah. What do you want us to do?": "sn24.mp3",
  "SN|Alhamdulillah. BP #/#, patient lebih selesa.": "sn25.mp3",
  "SN|Doktor, BP jatuh — #/#! Patient makin drowsy.": "sn26.mp3",
  "SN|Shock # at #:#. Resume CPR, doktor?": "sn27.mp3",
  "SN|Adrenaline # mg given at #:#, flushed # ml.": "sn28.mp3",
  "SN|Amiodarone # mg given.": "sn29.mp3",
  "SN|Atropine # mg total. Heart rate masih #. No response.": "sn30.mp3",
  "SN|Doktor, BP #/# — makin turun!": "sn31.mp3",
  "SN|* — dah bagi, doktor.": "sn32.mp3",
  "SN|* — done, doktor.": "sn33.mp3",
  "SN|SN Aishah: \"Doktor, left arm ada fistula. Nak cucuk branula kat mana?\"": "sn34.mp3",
  "SN|SN Aishah: \"Doktor, rhythm dah tukar kot? Tapi dah thrombolyse — kena CPR berapa lama?\"": "sn35.mp3",
  "SN|SN Aishah: \"Doktor, dua lagi pemain kena petir — dua-dua menjerit sakit. Yang ni tak bernafas. Siapa dulu?\"": "sn36.mp3",
  "SN|Sister: \"Zon Merah ada # katil, # patient. Ambulans call — another arrest, ETA # minit. Macam mana?\"": "sn37.mp3",
  "PPP|Pads on, monitor on. Rhythm kat screen, doktor.": "ppp00.mp3",
  "PPP|Ada pulse, doktor! Carotid kuat!": "ppp01.mp3",
  "PPP|Femoral pulse #, ikut pacer. Mechanical capture confirmed.": "ppp02.mp3",
  "PPP|Tak ada pulse, doktor!": "ppp03.mp3",
  "PPP|Tube masuk, # cm. EtCO₂ waveform ada.": "ppp04.mp3",
  "PPP|Pads belum lekat, doktor!": "ppp05.mp3",
  "PPP|Belum charge, doktor.": "ppp06.mp3",
  "PPP|SYNC on — machine cari R wave, tak jumpa. No shock delivered!": "ppp07.mp3",
  "PPP|Still tachy, doktor. Naikkan energy?": "ppp08.mp3",
  "PPP|Pacer on, demand mode, rate #. Naikkan mA sampai capture.": "ppp09.mp3",
  "PPP|Tube dah masuk, #% oxygen running.": "ppp10.mp3",
  "PPP|Energy changed — disarmed. Charge again.": "ppp11.mp3",
  "PPP|Defib disarmed (timeout).": "ppp12.mp3",
  "PPP|Bagging, #:# dengan compressions.": "ppp13.mp3",
  "PPP|High-flow oxygen on.": "ppp14.mp3",
  "PPP|Pulse ada, #/min, lemah. BP #/#.": "ppp15.mp3",
  "PPP|Pulse ada, #/min, regular. BP #/#.": "ppp16.mp3",
  "PPP|Charged # J.": "ppp17.mp3",
  "PPP|Charged # J, SYNC on.": "ppp18.mp3",
  "PPP|Capture at # mA! Every spike ada QRS. Check pulse, doktor?": "ppp19.mp3",
  "PPP|PPP Ravi: \"Doktor, bagging dia keras sangat. Very hard to ventilate.\"": "ppp20.mp3",
  "PPP|PPP Ravi: \"Banyak air keluar dari mulut, doktor. Nak tekan perut bagi air keluar dulu?\"": "ppp21.mp3",
  "PPP|PPP Ravi: \"Bay sebelah nak pinjam defib kita — yang dia orang rosak.\"": "ppp22.mp3",
  "PPP|PPP Ravi: \"Tak ada wall oxygen kat katil tambahan ni — cylinder tinggal suku je!\"": "ppp23.mp3",
  "HO|ADOI!! Doktor, saya pegang katil lagi!": "ho00.mp3",
  "HO|Blow dalam syringe # saat, baring, angkat kaki… still #, boss. Tak convert.": "ho01.mp3",
  "HO|* done.": "ho02.mp3",
  "HO|Dr Wei Jie: \"Boss, rate # ni… nak terus shock ke?\"": "ho03.mp3",
  "HO|Dr Wei Jie: \"Monitor ada rhythm, boss. Sinus tachy. Nak shock?\"": "ho04.mp3",
  "HO|Dr Wei Jie: \"Atropine tak jalan, boss. P waves and QRS langsung tak ikut each other.\"": "ho05.mp3",
  "HO|Dr Wei Jie: \"Wide complex, rate #, BP # systolic. Amiodarone drip dulu ke?\"": "ho06.mp3",
  "HO|Dr Wei Jie: \"Penetrating chest, no pulse — needle decompress terus, boss?\"": "ho07.mp3",
  "HO|Dr Wei Jie: \"Polymorphic VT ni, boss. Amiodarone #?\"": "ho08.mp3",
  "HO|Dr Wei Jie: \"Narrow complex, rate #. Adenosine # mg, boss?\"": "ho09.mp3",
  "PPK|Eh doktor, patient ada pulse lagi ni!": "ppk00.mp3",
  "PPK|Start compressions! Satu, dua, tiga…": "ppk01.mp3",
  "PPK|Clear!": "ppk02.mp3",
  "PPK|Eh — patient bergerak! Tangan dia tolak saya!": "ppk03.mp3",
  "PPK|Abang Din: \"Doktor, katil sebelah panggil saya — dia orang tak cukup tangan. Macam mana?\"": "ppk04.mp3",
  "MO|Stop compressions. Rhythm and pulse check.": "mo00.mp3",
  "MO|Stop CPR.": "mo01.mp3",
  "MO|Semua jauh! Oxygen away! CLEAR!": "mo02.mp3",
  "MO|The receiving team is on the way. Finish what you need and hand over.": "mo03.mp3",
  "MO|Specialist on the phone: \"Interpret the ECG for me. What is the diagnosis, which artery, and what other leads do you want?\"": "mo04.mp3",
  "MO|Specialist: \"PCI is # hours away. Tell me your reperfusion plan, your time target, THREE absolute contraindications you have excluded, and what happens afterwards.\"": "mo05.mp3",
  "MO|MO: \"Talk me through that. Where exactly do you decompress, with what, and what is the definitive procedure and its landmarks?\"": "mo06.mp3",
  "MO|Surgeon: \"BP is still # systolic after decompression. Where could he be bleeding from, and what is your resuscitation plan? CT or theatre?\"": "mo07.mp3",
  "MO|MO: \"What is her qSOFA and how did you get it? What do you think is going on, and from where?\"": "mo08.mp3",
  "MO|Specialist: \"She has had # ml/kg and the MAP is # with lactate #.#. What do you call this, and what are your next steps?\"": "mo09.mp3",
  "MO|MO: \"What is your diagnosis, and what makes you say it is not just cellulitis?\"": "mo10.mp3",
  "MO|Orthopaedic MO: \"Tell me about the LRINEC score — what goes into it, how do you read it, and should we wait for it before operating?\"": "mo11.mp3",
  "MO|MO: \"What are your transfusion targets here, and how will you correct his coagulopathy?\"": "mo12.mp3",
  "MO|Gastro MO: \"Give me a risk score, tell me when you want the endoscopy, and what are the options if the bleeding cannot be controlled?\"": "mo13.mp3",
  "MO|MO: \"Which phase is she in? What warning signs does she have, and how do you classify her?\"": "mo14.mp3",
  "MO|Specialist: \"Her HCT has dropped from # to # but she looks worse — HR #, BP #/#, tense abdomen. What does that mean and what will you do?\"": "mo15.mp3",
  "MO|Specialist: \"Nearest PCI centre is # hours away. What is your plan?\"": "mo16.mp3",
  "MO|Surgeon: \"On my way. Is he stable enough for CT?\"": "mo17.mp3",
  "MO|Orthopaedic MO: \"How sure are you? Should we wait for the LRINEC score?\"": "mo18.mp3",
  "MO|Gastro MO: \"What is his risk score? When do you want the scope, and what if he keeps bleeding?\"": "mo19.mp3",
  "MO|MO: \"What do these extra leads show, and how does that change what you give him?\"": "mo20.mp3",
  "MO|Orthopaedic MO: \"Read this pelvic film for me. What does it mean for him?\"": "mo21.mp3",
  "MO|MO: \"Go through these bloods for me. Which organs are in trouble?\"": "mo22.mp3",
  "MO|MO: \"What do you see on this film, and would a normal film reassure you?\"": "mo23.mp3",
  "MO|MO: \"Interpret these results for me. What do they tell you about him?\"": "mo24.mp3",
  "MO|MO: \"Interpret this full blood count against the one from the clinic.\"": "mo25.mp3"
};
const voxNorm = t => String(t).replace(/<[^>]+>/g, '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
const voxQ = []; let voxEl = null;
function speak(who, text) {
  if (typeof muted !== 'undefined' && muted) return;
  const k = voxNorm(text);
  let f = VOX[who + '|' + k];
  if (!f && / — dah bagi, doktor\.$/.test(k)) f = VOX['SN|* — dah bagi, doktor.'];
  if (!f && / — done, doktor\.$/.test(k)) f = VOX['SN|* — done, doktor.'];
  if (!f && who === 'HO' && / done\.$/.test(k)) f = VOX['HO|* done.'];
  if (!f) return;
  if (voxQ.length > 2) voxQ.splice(0, voxQ.length - 2);      // never fall far behind the action
  voxQ.push(f); if (!voxEl) voxNext();
}
function voxNext() {
  const f = voxQ.shift(); if (!f) { voxEl = null; return; }
  voxEl = new Audio('audio/' + f); voxEl.onended = voxEl.onerror = voxNext;
  const p = voxEl.play(); if (p && p.catch) p.catch(voxNext);
}
function voxStop() { voxQ.length = 0; if (voxEl) { voxEl.onended = voxEl.onerror = null; voxEl.pause(); voxEl = null; } }
