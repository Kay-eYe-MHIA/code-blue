// Case data for Code Blue. All patients, staff and the hospital are fictional.
// Stage model:
//   arrest stage : { r:'vf'|'pvt'|'pea'|'asys', hr?, need:{shocks,adr,cause,cpr}, next }
//   pulse stage  : { r:'svt'|'vt'|'chb', pulse:true, hr, bp:[s,d], fix:'adenosine'|'cardiovert'|'pace', minJ?, limit, failTo, next }
// `next` is a stage index, 'rosc' (arrest won) or 'stable' (peri-arrest won).
// need.adr counts total adrenaline doses given in the case; need.cpr is seconds of CPR in that stage.

const TEAM = {
  SN: 'SN Aishah',      // staff nurse: scribe and timekeeper
  HO: 'Dr Wei Jie',     // house officer
  PPP: 'PPP Ravi',      // assistant medical officer: airway and defib
  PPK: 'Abang Din',     // attendant: compressions
};

const CAUSES = {
  hypovol: 'Hypovolaemia', hyperk: 'Hyperkalaemia', tension: 'Tension pneumothorax',
  thrombosis: 'Pulmonary thrombosis', tamponade: 'Cardiac tamponade', hypoglyc: 'Hypoglycaemia', hypoxia: 'Hypoxia',
};

const CASES = [
  {
    id: 'mamak', title: 'Mamak Malam', diff: 'Mudah', sub: 'Chest pain during the bola match',
    brief: '22:40. Encik Rahman, 58 — diabetic, hypertensive, perokok tegar. Central chest pain while watching bola at the mamak. He collapsed at the triage counter and is being wheeled into Zon Merah, katil R1. Not responding, not breathing.',
    hx: 'Wife: "Sakit dada sejam dah, berpeluh-peluh." On metformin and amlodipine. No allergies.',
    exam: 'Unresponsive, agonal gasps. Chest rises equally with bagging. No signs of trauma.',
    vbg: 'pH 7.21 · K⁺ 4.3 · lactate 6.1 · Hb 14.2 · glucose 11.8',
    pocus: 'No pericardial effusion, RV not dilated. Heart quivering, not contracting.',
    stages: [{ r: 'vf', need: { shocks: 2 }, next: 'rosc' }],
    events: [{ t: 70, who: 'Waris', text: 'His wife is at the curtain, crying: "Doktor! Kenapa dengan suami saya?!"',
      choices: [
        { l: 'Ask a nurse to stay with her and update her', ok: 1, fb: 'Good. Family gets support, you stay on the code.' },
        { l: 'Leave the bedside to explain yourself', ok: 0, fb: 'The team leader should not leave the code. Delegate.' },
        { l: 'Ignore her', ok: 0, fb: 'Delegating someone to the family takes two seconds and matters a lot.' }] }],
    teach: ['VF: defibrillate as early as possible, then go straight back to compressions for 2 minutes.',
      'Adrenaline 1 mg after the 2nd shock, amiodarone 300 mg after the 3rd.',
      'After ROSC: 12-lead ECG. This man likely has a STEMI and needs the cath lab.'],
  },
  {
    id: 'svt', title: 'Kopi Kaw Tiga Cawan', diff: 'Mudah', sub: 'Palpitations before the exam',
    brief: '09:15. Cik Aina, 24, final-year student. Three cups of kopi kaw and no sleep. Sudden palpitations for 40 minutes. She is alert and talking, a bit anxious. Triaged to Zon Merah for a heart rate of 190.',
    hx: 'Patient: "Jantung saya laju sangat, doktor." No chest pain, no syncope. One similar episode last year that stopped on its own.',
    exam: 'Alert, GCS 15, warm peripheries, lungs clear. Pulse regular and very fast.',
    vbg: 'pH 7.44 · K⁺ 3.9 · lactate 1.4 · glucose 5.6',
    pocus: 'Good contractility, very fast. No effusion.',
    stages: [
      { r: 'svt', pulse: true, hr: 192, bp: [112, 70], fix: 'adenosine', limit: 1100, failTo: 1, next: 'stable' },
      { r: 'svt', pulse: true, hr: 204, bp: [76, 40], unstable: true, fix: 'cardiovert', minJ: 50, limit: 420, failTo: 2, next: 'stable' },
      { r: 'pvt', need: { shocks: 1 }, next: 'rosc' }],
    events: [{ t: 90, who: 'HO', text: 'Dr Wei Jie: "Boss, rate 190 ni… nak terus shock ke?"',
      choices: [
        { l: 'No — she is stable. Vagal manoeuvre, then adenosine', ok: 1, fb: 'Right. Stable narrow regular tachycardia: vagal, then adenosine.' },
        { l: 'Yes, defibrillate at 200 J now', ok: 0, fb: 'Never an unsynchronised shock on a patient with a pulse, and she is stable.' },
        { l: 'Give amiodarone 300 mg', ok: 0, fb: 'Not first line for a stable regular narrow-complex tachycardia.' }] }],
    teach: ['Stable regular narrow-complex tachycardia: modified Valsalva first, then adenosine 6 mg, then 12 mg as a rapid push with flush.',
      'Unstable (shock, altered conscious level, chest pain, heart failure): synchronised cardioversion with sedation.',
      'Always record a rhythm strip during adenosine.'],
  },
  {
    id: 'dengue', title: 'Musim Denggi', diff: 'Sederhana', sub: 'Day 5 of fever',
    brief: '15:30. Mr Kumar, 34, lorry driver. Day 5 of fever, NS1 positive at the klinik kesihatan three days ago. Vomiting since last night, giddy, very cold hands. He went limp in the triage chair. Katil R2.',
    hx: 'Brother: "Dia muntah banyak, tak makan tak minum dua hari." Passed black stool this morning.',
    exam: 'Cold and clammy to the elbows, capillary refill 5 seconds. Abdomen tender, air entry equal both sides. Trachea central.',
    vbg: 'pH 7.02 · K⁺ 4.8 · lactate 11.4 · Hct 54% · Hb 17.8 · glucose 4.9',
    pocus: 'IVC flat and collapsing. Heart empty and hyperdynamic — "kissing" ventricles. No effusion.',
    cause: 'hypovol',
    stages: [{ r: 'pea', hr: 128, need: { adr: 1, cause: 'hypovol', cpr: 120 }, next: 'rosc' }],
    events: [{ t: 110, who: 'HO', text: 'Dr Wei Jie: "Monitor ada rhythm, boss. Sinus tachy. Nak shock?"',
      choices: [
        { l: 'No. Organised rhythm without a pulse is PEA — CPR, adrenaline, find the cause', ok: 1, fb: 'Exactly. PEA is not shockable.' },
        { l: 'Yes, shock 200 J', ok: 0, fb: 'PEA is non-shockable. A shock does nothing useful here.' },
        { l: 'Stop CPR, he has a rhythm', ok: 0, fb: 'Treat the patient, not the monitor. No pulse means CPR.' }] }],
    teach: ['An organised rhythm with no pulse is PEA. It is never shocked.',
      'PEA is all about the cause. Severe dengue with plasma leak and bleeding: hypovolaemia. Give fluid, then blood.',
      'Adrenaline 1 mg as soon as you have access, then every 3–5 minutes.'],
  },
  {
    id: 'dialysis', title: 'Balik Kampung', diff: 'Sederhana', sub: 'Two missed dialysis sessions',
    brief: '07:50, third day of Chinese New Year. Puan Lim, 62, end-stage renal failure on haemodialysis. Missed two sessions while balik kampung. Weak since yesterday, then collapsed in the car park. Katil R1.',
    hx: 'Son: "She skipped dialysis this week, and ate a lot of mandarin oranges and bak kwa." Left arm fistula.',
    exam: 'Left brachial AV fistula. Fine basal crackles. Air entry equal. Trachea central.',
    vbg: 'pH 7.08 · K⁺ 8.1 (!!) · HCO₃ 9 · lactate 7.0 · glucose 6.2',
    pocus: 'No effusion. No organised contraction.',
    cause: 'hyperk',
    stages: [{ r: 'vf', need: { shocks: 3, adr: 1, cause: 'hyperk' }, next: 'rosc' }],
    events: [{ t: 150, who: 'SN', text: 'SN Aishah: "Doktor, left arm ada fistula. Nak cucuk branula kat mana?"',
      choices: [
        { l: 'Use the right arm or go IO. Never the fistula arm', ok: 1, fb: 'Good. Protect the fistula if you have another option.' },
        { l: 'Just use the fistula arm, faster', ok: 0, fb: 'Avoid the fistula arm when other access is available.' }] }],
    teach: ['Refractory VF in a dialysis patient: think hyperkalaemia and send a VBG early.',
      'Calcium gluconate 10% 30 ml (or chloride 10 ml) stabilises the membrane. Then insulin-dextrose and bicarbonate.',
      'Keep shocking every 2 minutes. Adrenaline after the 2nd shock, amiodarone after the 3rd.'],
  },
  {
    id: 'kapcai', title: 'Kapcai lawan Lori', diff: 'Sederhana', sub: 'Motorbike versus lorry',
    brief: '02:10. Aiman, 22, food-delivery rider. Kapcai hit by a lorry on the highway. The ambulance crew say he was talking at the scene, became breathless, then lost his pulse two minutes from the hospital. CPR in progress on arrival.',
    hx: 'Ambulance PPP: "Helmet on, hit on the right chest. Getting more and more sesak, then no pulse 2 minutes ago."',
    exam: 'Right chest: bruising, crepitus, NO breath sounds, hyper-resonant. Trachea pushed to the LEFT. Neck veins distended.',
    vbg: 'pH 7.15 · K⁺ 4.4 · lactate 8.0 · Hb 12.9',
    pocus: 'Right side: no lung sliding, "barcode" sign. No pericardial effusion. No free fluid.',
    cause: 'tension',
    stages: [{ r: 'pea', hr: 138, need: { adr: 0, cause: 'tension', cpr: 60 }, next: 'rosc' }],
    events: [{ t: 80, who: 'PPP', text: 'PPP Ravi: "Doktor, bagging dia keras sangat. Very hard to ventilate."',
      choices: [
        { l: 'Examine the chest now — think tension pneumothorax', ok: 1, fb: 'High airway pressure in chest trauma: examine and decompress.' },
        { l: 'Bag harder and faster', ok: 0, fb: 'Hyperventilation worsens a tension pneumothorax.' },
        { l: 'Wait for a chest X-ray', ok: 0, fb: 'Tension pneumothorax is a clinical diagnosis. Do not wait for imaging.' }] }],
    teach: ['Traumatic arrest: fix the cause first. Tension pneumothorax is a clinical diagnosis.',
      'Decompress at once (finger thoracostomy or needle), then chest tube.',
      'Hard-to-bag, absent breath sounds, tracheal deviation, distended neck veins.'],
  },
  {
    id: 'surau', title: 'Pengsan di Surau', diff: 'Sederhana', sub: 'Slow and getting slower',
    brief: '13:35. Haji Jalil, 71, fainted after Zohor prayers at the surau. Now drowsy, pale and sweaty. Pulse 32. Known heart disease, takes "ubat jantung". Katil R3.',
    hx: 'Grandson: "Atuk pening dua tiga hari ni." On bisoprolol and aspirin. No chest pain.',
    exam: 'Drowsy but rousable. Cold peripheries, cannon waves in the neck. Lungs: basal crackles.',
    vbg: 'pH 7.31 · K⁺ 4.6 · lactate 3.9 · glucose 7.1',
    pocus: 'Slow but organised contraction. No effusion.',
    stages: [
      { r: 'chb', pulse: true, hr: 32, bp: [72, 40], unstable: true, fix: 'pace', limit: 800, failTo: 1, next: 'stable' },
      { r: 'asys', need: { adr: 1, cpr: 120 }, next: 'rosc' }],
    events: [{ t: 200, who: 'HO', text: 'Dr Wei Jie: "Atropine tak jalan, boss. P waves and QRS langsung tak ikut each other."',
      choices: [
        { l: 'Complete heart block — start transcutaneous pacing', ok: 1, fb: 'Right. Atropine rarely works in complete heart block. Pace.' },
        { l: 'Keep giving atropine every minute', ok: 0, fb: 'Do not delay pacing in an unstable patient waiting for atropine to work.' },
        { l: 'Give adenosine', ok: 0, fb: 'Adenosine slows AV conduction. Dangerous here.' }] }],
    teach: ['Unstable bradycardia: atropine 1 mg (max 3 mg), but do not delay pacing.',
      'Transcutaneous pacing: rate 70, raise the current until every spike captures, then confirm a pulse.',
      'Sedation/analgesia for the awake patient. Alternative: adrenaline or dopamine infusion. Then refer cardiology.'],
  },
  {
    id: 'vt', title: 'Syif Malam Nasi Kandar', diff: 'Susah', sub: 'Fast, wide and crashing',
    brief: '03:20. Mr Tan, 66, old heart attack with a stent in 2019. Chest tightness and palpitations for 20 minutes after supper. He is grey, sweaty and confused. BP 76/42. Katil R1.',
    hx: 'Daughter: "He stopped his heart medicine two weeks ago." Previous stent at the cardiac centre.',
    exam: 'Confused, clammy. Pulse fast, thready. Lungs: bibasal crackles.',
    vbg: 'pH 7.28 · K⁺ 3.4 · Mg low · lactate 5.2',
    pocus: 'Poor contractility, very fast. No effusion.',
    stages: [
      { r: 'vt', pulse: true, hr: 186, bp: [76, 42], unstable: true, fix: 'cardiovert', minJ: 100, limit: 520, failTo: 1, next: 'stable' },
      { r: 'vf', need: { shocks: 2 }, next: 'rosc' }],
    events: [{ t: 60, who: 'HO', text: 'Dr Wei Jie: "Wide complex, rate 186, BP 76 systolic. Amiodarone drip dulu ke?"',
      choices: [
        { l: 'No, he is unstable — sedate and synchronised cardioversion', ok: 1, fb: 'Unstable tachycardia with a pulse: synchronised cardioversion.' },
        { l: 'Yes, amiodarone 150 mg over 10 minutes', ok: 0, fb: 'That is for stable VT. He is shocked and confused.' },
        { l: 'Adenosine 6 mg', ok: 0, fb: 'Not for an unstable wide-complex tachycardia.' }] }],
    teach: ['Unstable VT with a pulse: synchronised cardioversion, 100 J or more, with brief sedation.',
      'SYNC must be ON. An unsynchronised shock can land on the T wave and cause VF.',
      'No pulse? Then it is pulseless VT: SYNC off and defibrillate.'],
  },
  {
    id: 'raya', title: 'Megacode Malam Raya', diff: 'Susah', sub: 'Three rhythms, one long night',
    brief: '21:05, malam Raya. Makcik Zainab, 68, day 6 after a hip fracture fixation, discharged yesterday. Sudden breathlessness while making ketupat, then collapsed. Right calf swollen. Arrives with no pulse. Katil R1.',
    hx: 'Daughter: "Mak baru operate pinggul. Kaki kanan bengkak sejak semalam. Tiba-tiba sesak nafas."',
    exam: 'Cyanosed. Neck veins distended. Air entry equal, trachea central. Right calf swollen and firm.',
    vbg: 'pH 7.05 · K⁺ 4.7 · pCO₂ 78 · lactate 9.8 · glucose 8.0',
    pocus: 'Right ventricle hugely dilated, septum bowing to the left. No effusion. IVC plethoric.',
    cause: 'thrombosis',
    stages: [
      { r: 'pea', hr: 122, need: { adr: 1, cause: 'thrombosis', cpr: 120 }, next: 1 },
      { r: 'vf', need: { shocks: 2 }, next: 2 },
      { r: 'asys', need: { adr: 2, cpr: 100 }, next: 'rosc' }],
    events: [
      { t: 100, who: 'Waris', text: 'Six family members in baju raya push through the curtain, one filming on a phone.',
        choices: [
          { l: 'Ask security and a nurse to move them to the waiting area; one waris may stay', ok: 1, fb: 'Controlled, kind and safe.' },
          { l: 'Shout at them to get out', ok: 0, fb: 'It clears the room but damages trust. Delegate calmly.' },
          { l: 'Let everyone stay', ok: 0, fb: 'Crowding makes the code unsafe.' }] },
      { t: 420, who: 'SN', text: 'SN Aishah: "Doktor, rhythm dah tukar kot? Tapi dah thrombolyse — kena CPR berapa lama?"',
        choices: [
          { l: 'After thrombolysis, continue resuscitation for 60–90 minutes', ok: 1, fb: 'Yes. Give the thrombolytic time to work.' },
          { l: 'Stop at 20 minutes as usual', ok: 0, fb: 'After thrombolysis for PE, continue for at least 60–90 minutes.' }] }],
    teach: ['PEA after recent surgery with a swollen calf and a dilated RV: massive pulmonary embolism. Thrombolyse during CPR.',
      'Rhythms change. Re-check every 2 minutes and treat the rhythm in front of you.',
      'After thrombolysis, continue CPR for 60–90 minutes before stopping.'],
  },
  {
    id: 'pasar', title: 'Gaduh di Pasar Malam', diff: 'Sederhana', sub: 'One stab wound, left chest',
    brief: '21:45. Mr Siva, 29, stabbed once in the left chest during a fight at the pasar malam. He was talking in the ambulance, then went grey and lost his pulse at the ambulance bay. Katil R2.',
    hx: 'Friend: "Kena tikam sekali je, pisau lipat. Dia masih bercakap tadi dalam ambulans."',
    exam: '2 cm stab wound, left parasternal, 4th intercostal space. Neck veins very distended. Heart sounds muffled. Air entry EQUAL both sides, trachea central.',
    vbg: 'pH 7.18 · K⁺ 4.1 · lactate 7.4 · Hb 12.1',
    pocus: 'Large pericardial effusion with clot. Right ventricle collapsing. Lung sliding present both sides.',
    cause: 'tamponade',
    stages: [{ r: 'pea', hr: 140, need: { cause: 'tamponade', cpr: 60 }, next: 'rosc' }],
    events: [{ t: 75, who: 'HO', text: 'Dr Wei Jie: "Penetrating chest, no pulse — needle decompress terus, boss?"',
      choices: [
        { l: 'Air entry is equal and trachea central. Probe on the heart first — think tamponade', ok: 1, fb: 'Good. Distended neck veins with equal air entry points to the pericardium.' },
        { l: 'Yes, needle both sides and see', ok: 0, fb: 'Examine first. The findings here do not fit a tension pneumothorax.' },
        { l: 'Send him for CT thorax', ok: 0, fb: 'A pulseless patient never goes to the scanner.' }] }],
    teach: ['Penetrating chest wound with distended neck veins, muffled heart sounds and equal air entry: cardiac tamponade.',
      'Relieve it at once. Pericardiocentesis buys time; the definitive treatment is resuscitative thoracotomy and surgical repair.',
      'Ultrasound during the rhythm check finds tamponade in seconds.'],
  },
  {
    id: 'banjir', title: 'Banjir Kilat', diff: 'Sederhana', sub: 'Pulled from the flood water',
    brief: '18:20, monsoon season. Encik Faizal, 41, was swept away by a flash flood trying to save his car. Bomba pulled him out after about 8 minutes under water. CPR in progress in the back of a Hilux. Katil R1.',
    hx: 'Bomba officer: "Lebih kurang lapan minit dalam air. Tak ada nadi masa kami tarik naik. CPR sepanjang jalan."',
    exam: 'Cold, wet, cyanosed. Froth and muddy water at the mouth. Chest barely rises with the bag. No injuries seen.',
    vbg: 'pH 6.95 · pO₂ 28 · pCO₂ 95 · K⁺ 4.9 · lactate 13',
    pocus: 'No effusion. Heart standstill.',
    cause: 'hypoxia',
    stages: [{ r: 'asys', need: { adr: 1, cause: 'hypoxia', cpr: 120 }, next: 'rosc' }],
    events: [{ t: 60, who: 'PPP', text: 'PPP Ravi: "Banyak air keluar dari mulut, doktor. Nak tekan perut bagi air keluar dulu?"',
      choices: [
        { l: 'No. Suction, then intubate and ventilate with 100% oxygen', ok: 1, fb: 'Right. Drowning is a hypoxic arrest: the airway and oxygen are the treatment.' },
        { l: 'Yes, press on the abdomen to drain the lungs', ok: 0, fb: 'Abdominal thrusts cause aspiration and delay ventilation.' },
        { l: 'Skip ventilation, compressions only', ok: 0, fb: 'Compression-only CPR is wrong for drowning. He needs oxygen.' }] }],
    teach: ['Drowning is a hypoxic arrest. Ventilation and oxygen come first; secure the airway early.',
      'Do not try to drain water from the lungs. Suction the airway and ventilate.',
      'Asystole is not shockable: CPR, adrenaline every 3–5 minutes, fix the hypoxia.'],
  },
  {
    id: 'qt', title: 'QT Panjang', diff: 'Susah', sub: 'The rhythm that twists',
    brief: '11:05. Encik Zul, 38, on the methadone programme. Given azithromycin and an anti-vomiting injection at a clinic two days ago. Three fainting episodes this morning. He collapses again as he is moved onto katil R3.',
    hx: 'Wife: "Dia pengsan tiga kali pagi ni. Makan ubat methadone, tambah antibiotik baru." Vomiting and diarrhoea for 3 days.',
    exam: 'Unresponsive. No injuries. Chest clear, air entry equal.',
    vbg: 'pH 7.30 · K⁺ 2.8 (low) · Mg²⁺ 0.48 (low) · lactate 4.4',
    pocus: 'No effusion. Ventricles quivering.',
    stages: [{ r: 'tdp', need: { shocks: 1, mg: 1 }, next: 'rosc' }],
    events: [{ t: 90, who: 'HO', text: 'Dr Wei Jie: "Polymorphic VT ni, boss. Amiodarone 300?"',
      choices: [
        { l: 'No — amiodarone prolongs the QT. Defibrillate and give magnesium 2 g', ok: 1, fb: 'Correct. Torsades: unsynchronised shock if pulseless, magnesium 2 g, correct potassium.' },
        { l: 'Yes, amiodarone 300 mg', ok: 0, fb: 'Amiodarone lengthens the QT interval and can make torsades worse.' },
        { l: 'Synchronised cardioversion 50 J', ok: 0, fb: 'The machine cannot sync on a twisting rhythm, and he has no pulse. Defibrillate.' }] }],
    teach: ['Torsades de pointes: polymorphic VT with a long QT. Pulseless means defibrillate (SYNC off).',
      'Magnesium sulphate 2 g IV. Correct potassium. Stop QT-prolonging drugs (methadone, macrolides, ondansetron).',
      'Avoid amiodarone in torsades.'],
  },
  {
    id: 'af', title: 'Rumah Terbuka Deepavali', diff: 'Susah', sub: 'Fast, irregular and failing',
    brief: '20:30. Madam Kamala, 59, thyroid disease, ran out of carbimazole a month ago. Palpitations and breathlessness at her open house. Now she is drowsy, sweating, BP 78/45, lungs full of crackles. Katil R2.',
    hx: 'Son: "Mak stop ubat thyroid sebulan dah. Petang tadi mula berdebar, lepas tu sesak nafas."',
    exam: 'Drowsy, tremulous, warm. Goitre. Pulse fast and irregularly irregular. Crackles to mid-zones.',
    vbg: 'pH 7.29 · K⁺ 3.9 · lactate 5.0 · glucose 9.2',
    pocus: 'Fast, irregular, poor filling. B-lines both lungs. No effusion.',
    stages: [
      { r: 'af', pulse: true, hr: 168, bp: [78, 45], unstable: true, fix: 'cardiovert', minJ: 150, limit: 520, failTo: 1, next: 'stable' },
      { r: 'vf', need: { shocks: 2 }, next: 'rosc' }],
    events: [{ t: 70, who: 'HO', text: 'Dr Wei Jie: "Narrow complex, rate 168. Adenosine 6 mg, boss?"',
      choices: [
        { l: 'No, it is irregular — AF. She is unstable: sedate and synchronised cardioversion 150–200 J', ok: 1, fb: 'Right. Adenosine does not convert AF. Unstable AF gets synchronised cardioversion.' },
        { l: 'Yes, adenosine 6 then 12', ok: 0, fb: 'Adenosine is for regular narrow-complex tachycardia. This is irregular.' },
        { l: 'Just give fluids and watch', ok: 0, fb: 'She is in pulmonary oedema and shocked. She needs the rhythm fixed now.' }] }],
    teach: ['Irregularly irregular with no P waves is atrial fibrillation. Adenosine will not convert it.',
      'Unstable AF: synchronised cardioversion at 120–200 J biphasic, with sedation.',
      'Then treat the trigger: here a thyroid storm (beta-blocker, antithyroid drugs, steroids) with the medical team.'],
  },
  {
    id: 'petir', title: 'Petir di Padang Bola', diff: 'Susah', sub: 'Lightning at the evening match',
    brief: '18:50. Hakim, 19, struck by lightning during a kampung football match. Team-mates did CPR on the pitch and drove him in on a pickup. Two other players are walking wounded. Katil R1.',
    hx: 'Coach: "Kilat sambar tengah padang. Dia terus rebah. Kami tekan dada sampai sini, lebih kurang 10 minit."',
    exam: 'Fern-like burn across the chest. Pupils fixed and dilated (expected after lightning — not a reason to stop). Air entry equal.',
    vbg: 'pH 7.12 · K⁺ 5.1 · lactate 9.0 · CK pending',
    pocus: 'No effusion. No organised contraction.',
    stages: [
      { r: 'vf', need: { shocks: 1 }, next: 1 },
      { r: 'pea', hr: 58, need: { adr: 1, cpr: 100 }, next: 'rosc' }],
    events: [{ t: 50, who: 'SN', text: 'SN Aishah: "Doktor, dua lagi pemain kena petir — dua-dua menjerit sakit. Yang ni tak bernafas. Siapa dulu?"',
      choices: [
        { l: 'The one who is not breathing. In lightning strikes, treat the apparently dead first', ok: 1, fb: 'Yes — reverse triage. Lightning victims in arrest often survive with early CPR.' },
        { l: 'The screaming ones first, he is probably gone', ok: 0, fb: 'In lightning strikes the rule reverses: those who are talking will survive the wait.' },
        { l: 'Pupils are fixed and dilated — call it', ok: 0, fb: 'Fixed pupils after lightning are common and do not predict death.' }] }],
    teach: ['Lightning strike with several casualties: reverse triage — resuscitate those in arrest first.',
      'Fixed, dilated pupils after lightning are not a reason to stop.',
      'Rhythms change after the shock. Re-check every 2 minutes and treat what you find.'],
  },
];

// Extra interruptions when "Syif sesak" (overcrowded shift) is on. Two are picked at random per case.
const CROWD_EVENTS = [
  { who: 'SN', text: 'Sister: "Zon Merah ada 4 katil, 7 patient. Ambulans call — another arrest, ETA 3 minit. Macam mana?"', choices: [
    { l: 'Ask Sister to step down the most stable Red patient to Zon Kuning and inform the specialist on call', ok: 1, fb: 'Create a bay early and escalate. Good leadership.' },
    { l: 'Tell the ambulance to go to another hospital', ok: 0, fb: 'Diversion is not the MO\'s call. Create space and escalate to the specialist.' },
    { l: 'Deal with it when they arrive', ok: 0, fb: 'Three minutes of warning is a gift. Use it.' }] },
  { who: 'PPK', text: 'Abang Din: "Doktor, katil sebelah panggil saya — dia orang tak cukup tangan. Macam mana?"', choices: [
    { l: 'Dr Wei Jie takes over compressions now; phone Zon Kuning for one more pair of hands', ok: 1, fb: 'Compressions never stop. You asked for help early.' },
    { l: 'Stop compressions until he comes back', ok: 0, fb: 'Every pause drops coronary perfusion to zero.' },
    { l: 'Do the compressions yourself', ok: 0, fb: 'The team leader who compresses stops leading. Delegate.' }] },
  { who: 'PPP', text: 'PPP Ravi: "Bay sebelah nak pinjam defib kita — yang dia orang rosak."', choices: [
    { l: 'After this rhythm check. Meanwhile send someone for the spare from Zon Kuning', ok: 1, fb: 'Fair sharing without leaving your own patient unsafe.' },
    { l: 'Give it to them now', ok: 0, fb: 'Your patient may need a shock in the next two minutes.' },
    { l: 'Refuse. Not our problem', ok: 0, fb: 'Their patient matters too. Find a second machine.' }] },
  { who: 'PPP', text: 'PPP Ravi: "Tak ada wall oxygen kat katil tambahan ni — cylinder tinggal suku je!"', choices: [
    { l: 'Send the PPK for a full cylinder now; keep bagging', ok: 1, fb: 'Anticipate. A cylinder at 15 L/min empties fast.' },
    { l: 'Turn the flow down to 2 L/min to save oxygen', ok: 0, fb: 'An arrest needs high-flow oxygen. Get a new cylinder.' },
    { l: 'Stop ventilating until it is sorted', ok: 0, fb: 'Bag on room air if you must, but never stop ventilating.' }] },
  { who: 'Waris', text: 'Shouting from the corridor: "ENAM JAM kami tunggu! Mana doktor?!" Phones are filming.', choices: [
    { l: 'Ask Sister and the auxiliary police to handle it; someone explains the Red Zone comes first', ok: 1, fb: 'Stay on the code. Someone else communicates, calmly.' },
    { l: 'Walk out and argue with them', ok: 0, fb: 'You have left a patient in cardiac arrest.' },
    { l: 'Shout back from the bedside', ok: 0, fb: 'It escalates the crowd and distracts your team.' }] },
];

// Disaster mode: mass-casualty triage (START). d = description, by true category.
const MCI = {
  scenes: [
    'An express bus has overturned on the lebuhraya in heavy rain. 40 passengers. The first lorry-loads of casualties are 4 minutes away.',
    'A gas explosion at a food court during the lunch rush. Dozens of casualties are arriving by ambulance, private cars and on foot.',
    'A landslide has hit a row of hillside houses after three days of rain. Bomba is pulling people out and sending them straight to you.'],
  green: ['Walks in holding a bleeding forehead, shouting that he needs a doctor NOW.', 'Teenager with a deformed wrist, walking, crying loudly.', 'Woman covered in dust, walking, asking about her handbag.', 'Man limping with a twisted ankle, filming on his phone.', 'Pakcik with small cuts on both arms, walks up and asks for teh O.'],
  yellow: ['Open fracture of the thigh, bone visible. Lying still, answers questions.', 'Cannot move his legs after being thrown from his seat. Talking normally.', 'Burns to both forearms and the face is spared. Lying down, in pain, follows commands.', 'Pelvis very painful, cannot stand. Alert and orientated.', 'Deep cut across the abdomen with a dressing on. Calm, talking.'],
  red: ['Quiet. Lying on the ground, eyes half open.', 'Lying very still on a door used as a stretcher. Not complaining.', 'Pale and sweaty with a thigh wound soaked through the bandage.', 'Young man carried in by two friends, head lolling.', 'Makcik pulled out from under a table, clutching her chest.'],
  dead: ['Not moving. Massive head injury.', 'Pulled out last. Grey, limp, no chest movement.', 'Crushed under a beam for a long time. No movement at all.'],
  command: [
    { q: 'Before the first casualty arrives the ED is already at 180% capacity. Your first move?', a: ['Activate the hospital disaster plan and inform the specialist and the hospital director', 'Wait and see how many really come', 'Close the ED to walk-in patients on your own authority'], fb: 'Declare early. The disaster plan unlocks staff, space and supplies.' },
    { q: 'Forty patients are already in the department. Where do they go?', a: ['Rapid decant: discharge the fit, send admitted patients up to the wards now, move minor cases to a holding area', 'Leave everyone where they are', 'Send everybody home'], fb: 'Overcrowding is solved at the exit. Wards take their patients immediately in a disaster.' },
    { q: 'Three Merah casualties arrive together and you have one resus team.', a: ['Split the team, call in off-duty staff and other departments; the most senior doctor commands and does no procedures', 'The team leader intubates the first one personally', 'First come, first served'], fb: 'The commander keeps hands off and eyes up.' },
    { q: 'Relatives and reporters are packing the ambulance bay.', a: ['Open a family information centre and a media point away from the ED; security controls the doors', 'Let them in so they can find their relatives', 'Ignore them'], fb: 'Keep the ambulance bay clear and give families a place to get information.' },
    { q: 'A casualty tagged Kuning an hour ago now looks grey and drowsy.', a: ['Re-triage and upgrade to Merah — triage is dynamic', 'The tag stays; rules are rules', 'Send for a CT first'], fb: 'Triage is repeated. Patients change.' }],
};

// Names shown in rhythm questions.
const RHYTHM_NAMES = {
  sinus: 'Normal sinus rhythm', brady: 'Sinus bradycardia', stach: 'Sinus tachycardia', svt: 'SVT',
  af: 'Atrial fibrillation', vt: 'Ventricular tachycardia', tdp: 'Torsades de pointes', vf: 'Ventricular fibrillation',
  asys: 'Asystole', chb: 'Complete heart block', paced: 'Paced rhythm', stemi: 'Sinus rhythm with ST elevation',
};
const QUIZ_TIPS = {
  sinus: 'P before every QRS, regular, 60–100.', brady: 'Normal complexes, rate under 60.', stach: 'Normal complexes, rate over 100, P waves visible.',
  svt: 'Narrow, regular, about 150–250, no clear P waves.', af: 'Irregularly irregular, no P waves, wavy baseline.',
  vt: 'Wide, regular, fast. Check the pulse!', tdp: 'Wide complexes twisting around the baseline. Magnesium 2 g.',
  vf: 'Chaotic, no QRS. Shock.', asys: 'Flat line. Check leads and gain, then CPR and adrenaline.',
  chb: 'P waves and QRS march independently; slow wide escape.', paced: 'A sharp spike before every wide QRS.',
  stemi: 'ST segment lifted off the baseline. Activate the cath lab.',
};
