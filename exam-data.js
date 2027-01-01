// HO assessment content: simulated patients managed in real time.
//
// Station fields
//   ecg, bad/good : monitor rhythm and the vital signs at condition 0 and 100 (interpolated)
//   c0, drift     : starting condition (0–100) and how fast it falls per simulated minute if untreated
//   acts          : [id, tab, label, hint, options]   tabs: A assess · I investigate · T treat · C call & plan
//       r  result text shown in the log        p  marks              by  deadline (simulated minutes) for full marks
//       e  change in condition                 d  multiplies drift   iv  needs IV access first
//       c  dangerous: recorded as a critical error with this text
//       cBefore: only dangerous if that action has not been done yet (afterwards worth pAfter marks)
//       beforeOf: full marks only if done before that action       need / needMsg: blocked until that action is done
//       w  wrong but not dangerous (logged for the assessor, no marks)
//   vivas         : questions from the specialist, asked after action `on` (or at handover). Typed or spoken; marked by rubric.
//   plan          : handover options [label, v] with v 1 correct, 0 wrong, -1 dangerous
//
// Marking is simplified from common Malaysian CPG / international guidance. Review against local protocols before use.
const EXAM_MIN = 60;            // overall time limit in minutes
const EXAM_ACCESS = '1357';     // PIN candidates need to enter the assessment
const EXAM_PIN = '2468';        // assessor PIN for the marking sheet
const STATION_SECS = 330;       // real seconds per simulated patient
const SIM_MIN = 40;             // simulated minutes covered by one station

const EXAM = [
  {
    id: 'stemi', title: 'Chest pain', ecg: 'stemi', c0: 62, drift: 1.0,
    stem: 'Encik Rosli, 54, smoker, diabetic. Central crushing chest pain for 1 hour with sweating and vomiting. Triage: HR 52, BP 92/60, SpO₂ 96% on air. Brought straight to Zon Merah.',
    bad: { hr: 38, sbp: 66, dbp: 40, rr: 28, spo2: 88, t: 36.6, gcs: 11 }, good: { hr: 62, sbp: 110, dbp: 68, rr: 18, spo2: 98, t: 36.8, gcs: 15 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', 'ECG, SpO₂, NIBP', { p: 1, by: 5 }],
      ['hx', 'A', 'Focused history', 'Pain, risk factors, bleeding risk', { p: 2, r: 'Pain started 1 hour ago at rest, radiating to the jaw. No previous stroke, no bleeding, no recent surgery or trauma, not on anticoagulants. No sildenafil. No drug allergy.' }],
      ['exam', 'A', 'Examine', 'JVP, heart, lungs, pulses', { p: 1, r: 'JVP raised. Lungs clear. Heart sounds normal, no murmur. Pulses equal in both arms. Cold peripheries.' }],
      ['ecg', 'I', '12-lead ECG', 'Within 10 minutes', { p: 2, by: 10, r: '12-lead ECG: sinus bradycardia 52. ST elevation 3 mm in II, III, aVF. ST depression in I, aVL.' }],
      ['rv', 'I', 'Right-sided + posterior leads', 'V4R, V7–V9', { p: 2, need: 'ecg', needMsg: 'Do the 12-lead first.', r: 'V4R: ST elevation 1.5 mm. V7–V9: no ST elevation.' }],
      ['bloods', 'I', 'Bloods', 'FBC, renal, troponin, coag, glucose', { p: 1, iv: 1, r: 'Sent. Glucose 13.2. Troponin will take 1 hour.' }],
      ['cxr', 'I', 'Portable chest X-ray', '', { p: 1, r: 'Normal mediastinum, clear lung fields.' }],
      ['iv', 'T', 'IV access', 'Two cannulas', { p: 1, by: 8 }],
      ['asp', 'T', 'Aspirin 300 mg', 'Chewed', { p: 2, by: 10 }],
      ['p2y', 'T', 'Clopidogrel 300 mg', 'or ticagrelor 180 mg', { p: 2, by: 15 }],
      ['o2', 'T', 'High-flow oxygen', '15 L/min', { w: 'Oxygen given with SpO₂ 96% — not indicated' }],
      ['gtn', 'T', 'Sublingual GTN', 'Repeat every 5 min', { c: 'GTN given in an inferior STEMI with RV involvement and hypotension', e: -25, r: 'BP drops sharply after GTN!' }],
      ['morph', 'T', 'IV morphine, titrated', 'With antiemetic', { p: 1, iv: 1 }],
      ['fluid', 'T', 'IV fluid 250 ml bolus', 'Reassess after each', { p: 2, iv: 1, e: 12, d: 0.6, r: 'BP improves after the bolus.' }],
      ['atro', 'T', 'Atropine 0.6 mg IV', 'For bradycardia', { p: 1, iv: 1, e: 5 }],
      ['frus', 'T', 'IV frusemide 40 mg', '', { c: 'Diuretic given to a preload-dependent RV infarct', e: -15, iv: 1 }],
      ['bb', 'T', 'IV metoprolol', '', { c: 'Beta-blocker given with bradycardia and hypotension', e: -20, iv: 1 }],
      ['nsaid', 'T', 'IM diclofenac', '', { c: 'NSAID (and IM injection) given in STEMI', e: -5 }],
      ['lysis', 'T', 'Thrombolysis', 'Tenecteplase, weight-based', { p: 4, by: 30, iv: 1, need: 'ecg', needMsg: 'You have no ECG diagnosis yet.', e: 20, d: 0.3, cBefore: 'hx', cOnly: 'Thrombolysed without checking for contraindications', r: 'Tenecteplase given. Time noted.' }],
      ['hep', 'T', 'Enoxaparin', 'Adjunct anticoagulation', { p: 1, iv: 1 }],
      ['pads', 'T', 'Defibrillator at bedside', 'Pads ready', { p: 1 }],
      ['senior', 'C', 'Inform MO / specialist', 'Discuss reperfusion', { p: 2, by: 15, r: 'Specialist: "Nearest PCI centre is 3 hours away. What is your plan?"' }],
      ['pci', 'C', 'Call the PCI centre', 'Arrange transfer after lysis', { p: 2 }],
      ['wait', 'C', 'Wait for troponin', 'Before deciding treatment', { c: 'Reperfusion delayed to wait for troponin', e: -15 }],
      ['ccu', 'C', 'Refer CCU / medical', 'Admission', { p: 1 }],
    ],
    vivas: [
      { on: 'ecg', q: 'Specialist on the phone: "Interpret the ECG for me. What is the diagnosis, which artery, and what other leads do you want?"', max: 4, rub: [
        ['Inferior STEMI', 'inferior'], ['STEMI named', 'stemi|st.?elevation (mi|myocard)|myocardial infarct'], ['Right coronary artery', 'rca|right coronary'], ['Right-sided leads (V4R) for RV infarct', 'v4r|right.?sided|right ventric|rv '], ['Posterior leads V7–V9', 'v7|v8|v9|posterior'], ['Reciprocal changes', 'reciprocal']] },
      { on: 'senior', q: 'Specialist: "PCI is 3 hours away. Tell me your reperfusion plan, your time target, THREE absolute contraindications you have excluded, and what happens afterwards."', max: 6, rub: [
        ['Fibrinolysis / thrombolysis', 'thromboly|fibrinoly|lysis|lyse'], ['Agent named', 'tenecteplase|tnk|streptokinase|alteplase'], ['Door-to-needle within 30 minutes', '30 ?min|thirty|door.?to.?needle'],
        ['Previous intracranial haemorrhage', 'intracranial (ha?emorr|bleed)|\\bich\\b|ha?emorrhagic stroke'], ['Recent ischaemic stroke', 'isch(a)?emic stroke|recent stroke|stroke (within|in the last)'], ['Active bleeding / bleeding diathesis', 'active bleed|bleeding diathesis|active internal'], ['Aortic dissection', 'dissection'], ['Intracranial tumour / AVM / recent head injury', 'neoplasm|tumou?r|avm|malformation|head (trauma|injury)'],
        ['Check for failed lysis (ST resolution < 50%)', 'st resolution|50 ?%|failed|rescue'], ['Transfer for PCI (pharmaco-invasive)', 'pharmaco.?invasive|transfer|rescue pci|angiogra|pci']] }],
    plan: [['CCU after thrombolysis, with transfer for PCI arranged', 1], ['General medical ward, repeat ECG tomorrow', -1], ['Observe in Zon Kuning until the troponin is back', -1], ['Discharge with a cardiology clinic appointment', -1]],
  },
  {
    id: 'trauma', title: 'Polytrauma', ecg: 'stach', c0: 46, drift: 2.3,
    stem: 'Aiman, 28, motorcyclist hit by a car at high speed, brought in by ambulance on a spinal board. Agitated and gasping. Triage: RR 36, SpO₂ 84% on a non-rebreather mask, HR 135, BP 80/50.',
    bad: { hr: 165, sbp: 48, dbp: 28, rr: 46, spo2: 68, t: 35.4, gcs: 5 }, good: { hr: 104, sbp: 106, dbp: 66, rr: 22, spo2: 97, t: 36.2, gcs: 14 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', '', { p: 1, by: 4 }],
      ['primary', 'A', 'Primary survey', 'c-ABCDE', { p: 2, by: 5, r: 'A: talking, airway patent. B: trachea deviated to the LEFT, right chest hyper-resonant with NO breath sounds, neck veins distended. C: HR 135, BP 80/50, pelvis tender and unstable, abdomen tender. D: GCS 13, pupils equal. E: right thigh swollen.' }],
      ['hx', 'A', 'AMPLE history', 'From the ambulance crew', { p: 1, r: 'Hit on the right side, thrown 5 metres. Helmet on. No known illness, no allergies. Last meal 3 hours ago.' }],
      ['spring', 'A', 'Spring the pelvis again', 'Re-check stability', { w: 'Repeated pelvic springing — dislodges clot', e: -5 }],
      ['efast', 'I', 'eFAST', 'Bedside ultrasound', { p: 2, r: 'eFAST: free fluid in Morison\'s pouch. No pericardial effusion.' }],
      ['bloods', 'I', 'Bloods + GXM', 'FBC, coag, VBG, 6 units', { p: 1, iv: 1, r: 'Sent. VBG: pH 7.18, lactate 6.8, Hb 9.4.' }],
      ['cxr', 'I', 'Chest X-ray', '', { p: 1, cBefore: 'decomp', c: 'Chest decompression delayed for a chest X-ray', e: -18, r: 'CXR: right lung re-expanded, chest tube in position, multiple right rib fractures.' }],
      ['pelx', 'I', 'Pelvic X-ray', '', { p: 1, r: 'Open-book pelvic fracture.' }],
      ['ct', 'I', 'Whole-body CT now', '', { c: 'Haemodynamically unstable patient sent to CT', e: -28, r: 'He deteriorates in the scanner corridor.' }],
      ['o2', 'T', 'High-flow O₂ + C-spine', 'Collar and blocks', { p: 2, by: 5, e: 3 }],
      ['decomp', 'T', 'Decompress right chest', 'Needle / finger thoracostomy', { p: 4, by: 6, e: 26, d: 0.45, r: 'Hiss of air. SpO₂ climbing, trachea returning to the midline.' }],
      ['ctube', 'T', 'Chest tube, right', '5th ICS, underwater seal', { p: 2, need: 'decomp', needMsg: 'He needs immediate decompression first.', e: 5, r: 'Chest tube in, swinging and bubbling. 200 ml blood.' }],
      ['rsi', 'T', 'Intubate + ventilate', 'RSI', { cBefore: 'decomp', c: 'Positive-pressure ventilation before decompressing a tension pneumothorax', e: -30, r: 'Intubated.' }],
      ['iv', 'T', 'Two large-bore IV', '', { p: 1, by: 6 }],
      ['binder', 'T', 'Pelvic binder', 'At the greater trochanters', { p: 2, by: 15, e: 8, d: 0.8 }],
      ['blood', 'T', 'Blood: activate MTP', 'O-neg, 1:1:1', { p: 3, by: 20, iv: 1, e: 16, d: 0.6, r: 'Safe-O blood running through the rapid infuser.' }],
      ['txa', 'T', 'Tranexamic acid 1 g', 'Within 3 hours', { p: 2, by: 25, iv: 1 }],
      ['saline', 'T', '2 L saline, fast', '', { w: 'Large-volume crystalloid — worsens coagulopathy', e: -6, iv: 1 }],
      ['analg', 'T', 'IV fentanyl, titrated', '', { p: 1, iv: 1 }],
      ['splint', 'T', 'Splint the femur', 'Traction splint', { p: 1 }],
      ['warm', 'T', 'Warm the patient', 'Blankets, warm fluids', { p: 1 }],
      ['team', 'C', 'Activate trauma team', 'Call senior help', { p: 2, by: 5 }],
      ['surg', 'C', 'Surgical + ortho referral', 'Urgent, to the bedside', { p: 3, by: 30, r: 'Surgeon: "On my way. Is he stable enough for CT?"' }],
      ['ot', 'C', 'Alert theatre + anaesthetist', '', { p: 1 }],
    ],
    vivas: [
      { on: 'decomp', q: 'MO: "Talk me through that. Where exactly do you decompress, with what, and what is the definitive procedure and its landmarks?"', max: 5, rub: [
        ['Needle or finger thoracostomy', 'needle|finger|thoracostomy'], ['2nd ICS mid-clavicular or 4th/5th ICS anterior/mid-axillary', '2nd|second|4th|5th|fourth|fifth'], ['Line named', 'mid.?clavicular|axillary'], ['Large-bore cannula (14/16 G)', '14 ?g|16 ?g|large.?bore'],
        ['Chest tube / intercostal drain', 'chest (tube|drain)|intercostal (drain|catheter)|\\bctd\\b|\\bicd\\b'], ['Safe triangle', 'safe triangle|pectoralis|latissimus'], ['Underwater seal', 'underwater|seal'], ['Reassess / repeat chest X-ray', 're.?assess|repeat|cxr|x.?ray']] },
      { on: 'surg', q: 'Surgeon: "BP is still 80 systolic after decompression. Where could he be bleeding from, and what is your resuscitation plan? CT or theatre?"', max: 6, rub: [
        ['Sources: chest, abdomen, pelvis, long bones, external', 'abdom|long bone|femur|external|retroperiton|chest|h(a)?emothorax|pelvi'], ['eFAST', 'e?fast\\b|ultrasound'], ['Pelvic binder', 'binder'],
        ['Blood products early / MTP', 'massive transfusion|mtp|packed cell|prbc|blood|o.?neg|safe.?o'], ['Balanced ratio 1:1:1', '1 ?: ?1|ffp|platelet'], ['Tranexamic acid', 'tranexamic|txa'], ['Permissive hypotension / limit crystalloid', 'permissive|limit|avoid (excess|large|crystalloid)'],
        ['Theatre, not CT, because he is unstable', 'theatre|laparotomy|\\bot\\b|operat|not (for )?ct|no ct|unstable']] }],
    plan: [['Straight to theatre for damage-control laparotomy', 1], ['CT to grade the injuries, then decide', -1], ['Orthopaedic ward for pelvic fixation tomorrow', -1], ['Observe in Zon Kuning with serial examinations', -1]],
  },
  {
    id: 'sepsis', title: 'Fever and confusion', ecg: 'stach', c0: 56, drift: 1.3,
    stem: 'Puan Halimah, 67, diabetic. Two days of fever and vomiting; confused since this morning. Triage: T 39.2 °C, HR 124, BP 82/48, RR 28, SpO₂ 92% on air.',
    bad: { hr: 152, sbp: 56, dbp: 30, rr: 38, spo2: 84, t: 39.8, gcs: 8 }, good: { hr: 98, sbp: 106, dbp: 62, rr: 20, spo2: 97, t: 38.2, gcs: 15 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', '', { p: 1, by: 5 }],
      ['hx', 'A', 'History from daughter', '', { p: 1, r: 'Fever, vomiting, left loin pain and burning urine for 2 days. On metformin. No drug allergy. Normally independent.' }],
      ['exam', 'A', 'Examine', 'Source hunt', { p: 2, r: 'GCS 13 (E3 V4 M6). Dry, CRT 4 s. Chest clear. Left renal angle very tender. No neck stiffness, no rash, no wounds.' }],
      ['gluc', 'A', 'Capillary glucose', '', { p: 1, r: 'Glucose 19.4 mmol/L, ketones 0.4.' }],
      ['lact', 'I', 'VBG + lactate', '', { p: 2, by: 15, r: 'pH 7.29, HCO₃ 16, lactate 4.6 mmol/L.' }],
      ['cult', 'I', 'Blood cultures ×2', 'Before antibiotics', { p: 2, beforeOf: 'abx', r: 'Two sets taken.' }],
      ['urine', 'I', 'Urine dipstick + culture', '', { p: 1, r: 'Leucocytes 3+, nitrite positive, blood 2+.' }],
      ['bloods', 'I', 'FBC, renal, LFT, CRP', '', { p: 1, iv: 1, r: 'WCC 22.4, platelets 98, creatinine 210, CRP 280.' }],
      ['cxr', 'I', 'Chest X-ray', '', { p: 1, r: 'Clear lung fields.' }],
      ['usg', 'I', 'Bedside ultrasound KUB', '', { p: 2, r: 'Left hydronephrosis with a 9 mm stone at the pelvi-ureteric junction.' }],
      ['ctb', 'I', 'CT brain', 'For the confusion', { w: 'CT brain ordered before resuscitation — confusion is from sepsis' }],
      ['o2', 'T', 'Oxygen', 'Target SpO₂ ≥ 94%', { p: 1, e: 3 }],
      ['iv', 'T', 'IV access', 'Two cannulas', { p: 1, by: 8 }],
      ['fluid', 'T', 'Crystalloid 30 ml/kg', 'Boluses, reassess', { p: 3, by: 20, iv: 1, e: 15, d: 0.7, r: 'After 30 ml/kg: MAP 55, lactate 5.8, urine output 10 ml in the last hour.' }],
      ['abx', 'T', 'Broad-spectrum IV antibiotics', 'Within the first hour', { p: 3, by: 25, iv: 1, e: 10, d: 0.6 }],
      ['norad', 'T', 'Noradrenaline infusion', 'Target MAP ≥ 65', { p: 3, iv: 1, need: 'fluid', needMsg: 'She has had no fluid resuscitation yet.', e: 16, d: 0.6, r: 'MAP rising to 66 on noradrenaline.' }],
      ['cath', 'T', 'Urinary catheter', 'Hourly urine output', { p: 1 }],
      ['insulin', 'T', 'Insulin infusion', 'Per protocol', { p: 1, iv: 1 }],
      ['frus', 'T', 'IV frusemide', 'To improve urine output', { c: 'Diuretic given in septic shock', e: -15, iv: 1 }],
      ['hydro', 'T', 'IV hydrocortisone', 'As first treatment', { w: 'Steroid given before fluids and vasopressor' }],
      ['senior', 'C', 'Inform MO / specialist', '', { p: 2, by: 15 }],
      ['uro', 'C', 'Urology referral', 'Decompress the kidney', { p: 3, need: 'usg', needMsg: 'Urology: "What does the imaging show?"', r: 'Urology will take her for an urgent nephrostomy.' }],
      ['icu', 'C', 'Refer ICU / HDU', '', { p: 2 }],
    ],
    vivas: [
      { on: 'exam', q: 'MO: "What is her qSOFA and how did you get it? What do you think is going on, and from where?"', max: 4, rub: [
        ['qSOFA 3', 'qsofa.{0,12}3|3 ?/ ?3|score (of|is|=)? ?3|three'], ['Respiratory rate ≥ 22', '\\brr\\b|resp'], ['Systolic BP ≤ 100', 'sbp|systolic|\\bbp\\b|blood pressure|hypotens'], ['Altered mentation', 'gcs|confus|mental|mentation|conscious'], ['Sepsis / septic shock', 'sepsis|septic'], ['Urinary source', 'urin|uti|pyelo|urosepsis|kidney']] },
      { on: 'fluid', q: 'Specialist: "She has had 30 ml/kg and the MAP is 55 with lactate 5.8. What do you call this, and what are your next steps?"', max: 5, rub: [
        ['Septic shock', 'septic shock'], ['Noradrenaline first line', 'noradrenalin|norepinephrin|norad'], ['Target MAP ≥ 65', '65'], ['Repeat lactate', 'lactate'], ['Source control (imaging, drainage, urology)', 'source|ultrasound|\\bct\\b|obstruct|drain|urolog|nephrostomy'],
        ['ICU / HDU', 'icu|hdu|intensive|critical care'], ['Hydrocortisone if refractory', 'hydrocort|steroid'], ['Central / arterial line', 'central|cvl|cvc|arterial|art line']] }],
    plan: [['ICU/HDU, with urgent urological drainage', 1], ['General medical ward on IV antibiotics', 0], ['Discharge on oral antibiotics, clinic review', -1], ['Keep in Zon Kuning until the cultures are back', -1]],
  },
  {
    id: 'nf', title: 'Painful leg', ecg: 'stach', c0: 60, drift: 1.1,
    stem: 'Mr Ganesan, 55, poorly controlled diabetes. Left leg pain for 2 days after a small scratch, now screaming with pain. Triage: T 38.8 °C, HR 120, BP 95/60, SpO₂ 96%.',
    bad: { hr: 150, sbp: 58, dbp: 34, rr: 34, spo2: 88, t: 39.9, gcs: 10 }, good: { hr: 100, sbp: 110, dbp: 66, rr: 20, spo2: 97, t: 38.4, gcs: 15 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', '', { p: 1, by: 5 }],
      ['hx', 'A', 'History', '', { p: 1, r: 'Scratched his shin on a gate 3 days ago. Pain is "the worst ever" and spreading by the hour. Diabetes for 10 years, misses his insulin. Ate 2 hours ago.' }],
      ['exam', 'A', 'Examine the leg', 'Look, feel, compare', { p: 2, by: 10, r: 'Left calf tense and swollen. Dusky purple skin, haemorrhagic bullae, crepitus on palpation. Skin over the shin is numb. Pain far out of proportion. Erythema has passed the line drawn at the clinic 2 hours ago. Foot pulses present.' }],
      ['mark', 'A', 'Mark the margin + time', '', { p: 1 }],
      ['gluc', 'A', 'Capillary glucose + ketones', '', { p: 1, r: 'Glucose 24.8 mmol/L, ketones 3.1.' }],
      ['bloods', 'I', 'FBC, CRP, renal, CK', 'For risk scoring', { p: 2, iv: 1, r: 'WCC 26, Hb 10.8, sodium 128, creatinine 190, glucose 24, CRP 310.' }],
      ['vbg', 'I', 'VBG + lactate', '', { p: 1, r: 'pH 7.21, HCO₃ 12, lactate 4.2.' }],
      ['cult', 'I', 'Blood cultures', 'Before antibiotics', { p: 1, beforeOf: 'abx' }],
      ['xr', 'I', 'X-ray of the leg', '', { p: 1, r: 'Gas tracking along the soft-tissue planes. No fracture.' }],
      ['mri', 'I', 'MRI, refer after the report', '', { c: 'Surgical referral delayed for MRI', e: -16 }],
      ['dopp', 'I', 'Doppler for DVT', '', { w: 'Doppler ordered — this is not a DVT' }],
      ['iv', 'T', 'IV access', '', { p: 1, by: 8 }],
      ['fluid', 'T', 'IV crystalloid resuscitation', '', { p: 2, by: 20, iv: 1, e: 12, d: 0.8 }],
      ['abx', 'T', 'Broad-spectrum IV antibiotics', 'Including clindamycin', { p: 3, by: 25, iv: 1, e: 8, d: 0.75 }],
      ['analg', 'T', 'IV morphine, titrated', '', { p: 1, iv: 1 }],
      ['insulin', 'T', 'Insulin infusion', 'DKA protocol', { p: 2, iv: 1, e: 5 }],
      ['nbm', 'T', 'Nil by mouth, consent, GXM', 'Prepare for theatre', { p: 1 }],
      ['oral', 'T', 'Oral cloxacillin', '', { c: 'Oral antibiotics for a necrotising infection', e: -10 }],
      ['incise', 'T', 'Incise the bullae', 'At the bedside', { w: 'Bedside incision of bullae instead of surgical referral' }],
      ['senior', 'C', 'Inform MO / specialist', '', { p: 2, by: 15 }],
      ['surg', 'C', 'URGENT ortho / surgical referral', 'Debridement tonight', { p: 4, by: 20, e: 10, d: 0.6, r: 'Orthopaedic MO: "How sure are you? Should we wait for the LRINEC score?"' }],
      ['anaes', 'C', 'Inform anaesthetist + theatre', '', { p: 1 }],
      ['icu', 'C', 'Refer ICU / HDU', 'Post-operative bed', { p: 1 }],
    ],
    vivas: [
      { on: 'exam', q: 'MO: "What is your diagnosis, and what makes you say it is not just cellulitis?"', max: 5, rub: [
        ['Necrotising fasciitis', 'necroti[sz]ing|nec ?fasc|\\bnf\\b|fasciitis'], ['Pain out of proportion', 'out of proportion|severe pain|disproportion'], ['Haemorrhagic bullae', 'bulla|blister'], ['Crepitus / gas', 'crepit|gas'], ['Dusky skin / necrosis', 'dusky|necros|purpl|discolo'],
        ['Rapid progression', 'rapid|progress|spread'], ['Systemic toxicity', 'toxic|sepsis|septic|tachy|hypotens|shock'], ['Skin anaesthesia / tense oedema', 'tense|woody|an(a)?esthesia|numb']] },
      { on: 'surg', q: 'Orthopaedic MO: "Tell me about the LRINEC score — what goes into it, how do you read it, and should we wait for it before operating?"', max: 5, rub: [
        ['CRP', 'crp|c.?reactive'], ['White cell count', 'wcc|wbc|white|twc|leu[ck]ocyte'], ['Haemoglobin', 'h(a)?emoglobin|\\bhb\\b'], ['Sodium', 'sodium|\\bna\\b'], ['Creatinine', 'creatinine'], ['Glucose', 'glucose|sugar'],
        ['≥ 6 suspicious, ≥ 8 high risk', '\\b6\\b|\\b8\\b|six|eight'], ['Do not wait — clinical diagnosis, a low score does not exclude it', 'not (wait|exclude|rule|delay)|clinical|don.?t wait|no need|should ?n.?t|cannot']] }],
    plan: [['Emergency theatre tonight for radical debridement', 1], ['Medical ward, IV antibiotics, review in 48 hours', -1], ['MRI first, operate if confirmed', -1], ['Discharge with oral antibiotics and daily dressing', -1]],
  },
  {
    id: 'ugib', title: 'Vomiting blood', ecg: 'stach', c0: 46, drift: 1.8,
    stem: 'Mr Lee, 49, heavy alcohol use. Three large fresh haematemeses (about 1 litre) and black stool today. Vomits blood again as he is wheeled in. Triage: HR 130, BP 78/40, RR 24, drowsy.',
    bad: { hr: 165, sbp: 48, dbp: 26, rr: 36, spo2: 80, t: 35.8, gcs: 5 }, good: { hr: 100, sbp: 102, dbp: 60, rr: 20, spo2: 97, t: 36.4, gcs: 14 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', '', { p: 1, by: 4 }],
      ['hx', 'A', 'History from wife', '', { p: 1, r: 'Drinks daily for 20 years. Banding of varices in 2022, defaulted follow-up. No NSAIDs, no blood thinners.' }],
      ['exam', 'A', 'Examine', '', { p: 1, r: 'Jaundiced, spider naevi, ascites, splenomegaly. Melaena on rectal examination. GCS 13, drowsy. Blood pooling in the mouth.' }],
      ['airway', 'A', 'Airway: left lateral + suction', 'Call for airway help', { p: 2, by: 8, e: 5 }],
      ['bloods', 'I', 'FBC, coag, renal, LFT, GXM', '6 units', { p: 2, by: 10, iv: 1, r: 'Hb 6.1, platelets 58, INR 2.1, urea 18, bilirubin 86.' }],
      ['vbg', 'I', 'VBG + lactate', '', { p: 1, r: 'pH 7.24, lactate 6.2.' }],
      ['cxr', 'I', 'Erect chest X-ray', '', { w: 'Sent a shocked patient for an erect chest X-ray' }],
      ['iv', 'T', 'Two large-bore IV', '', { p: 2, by: 5 }],
      ['blood', 'T', 'Transfuse now; activate MTP', 'Do not wait for the Hb', { p: 3, by: 15, iv: 1, e: 18, d: 0.6, r: 'Safe-O blood running.' }],
      ['saline', 'T', '3 L saline, target SBP 120', '', { c: 'Over-resuscitation with crystalloid in a variceal bleed', e: -10, iv: 1, r: 'He vomits a large amount of fresh blood again.' }],
      ['terli', 'T', 'Terlipressin 2 mg IV', 'or octreotide', { p: 3, by: 20, iv: 1, e: 10, d: 0.7 }],
      ['abx', 'T', 'Ceftriaxone 1 g IV', '', { p: 2, iv: 1 }],
      ['ppi', 'T', 'IV pantoprazole', '', { p: 1, iv: 1 }],
      ['ffp', 'T', 'FFP, platelets, vitamin K', 'Correct coagulopathy', { p: 2, iv: 1, need: 'bloods', needMsg: 'No coagulation result yet.', e: 6 }],
      ['ett', 'T', 'Intubate', 'Airway protection', { p: 2, e: 5, r: 'Intubated by the anaesthetic MO. Airway secure.' }],
      ['bb', 'T', 'Oral propranolol', 'Lower portal pressure', { c: 'Beta-blocker given during an acute bleed with shock', e: -20 }],
      ['ngt', 'T', 'NG tube + iced lavage', '', { w: 'Iced gastric lavage — no benefit' }],
      ['txa', 'T', 'Tranexamic acid', '', { w: 'Tranexamic acid in GI bleeding — no proven benefit' , iv: 1 }],
      ['senior', 'C', 'Inform MO / specialist', '', { p: 2, by: 10 }],
      ['ogds', 'C', 'Urgent endoscopy referral', 'Surgical / gastro on call', { p: 3, by: 25, r: 'Gastro MO: "What is his risk score? When do you want the scope, and what if he keeps bleeding?"' }],
      ['icu', 'C', 'Refer ICU / HDU', '', { p: 1 }],
    ],
    vivas: [
      { on: 'blood', q: 'MO: "What are your transfusion targets here, and how will you correct his coagulopathy?"', max: 4, rub: [
        ['Restrictive Hb target 7–8 g/dL', '\\b7\\b|\\b8\\b|70|80|restrictive'], ['Avoid over-transfusion (portal pressure, rebleeding)', 'over.?transfus|portal|rebleed|avoid (excess|over)'], ['Platelets if < 50', 'platelet'], ['FFP / cryoprecipitate for INR > 1.5', 'ffp|fresh frozen|cryo|fibrinogen|inr'], ['Vitamin K', 'vitamin k|vit k'], ['Calcium', 'calcium']] },
      { on: 'ogds', q: 'Gastro MO: "Give me a risk score, tell me when you want the endoscopy, and what are the options if the bleeding cannot be controlled?"', max: 5, rub: [
        ['Glasgow-Blatchford / Rockall', 'blatchford|gbs|rockall|aims65'], ['After resuscitation, within 12 hours for varices', '12 ?h|twelve|24 ?h|after resus|within|urgent'], ['Band ligation', 'band|ligation|evl'], ['Balloon tamponade (Sengstaken-Blakemore)', 'sengstaken|blakemore|balloon|tamponade|minnesota'], ['Intubate first', 'intubat'], ['TIPS / interventional radiology', 'tips|shunt|radiolog|emboli'], ['Surgery / ICU', 'surg|icu|hdu']] }],
    plan: [['ICU/HDU, endoscopy as soon as he is resuscitated', 1], ['General ward, endoscopy on tomorrow\'s list', -1], ['Zon Kuning for observation, repeat Hb in 6 hours', -1], ['Discharge with a PPI', -1]],
  },
  {
    id: 'triage', title: 'Triage counter', kind: 'triage', secs: 15,
    stem: 'You are covering the primary triage counter during a busy evening. Patients arrive one after another. You have 15 seconds each to send them to Zon Merah (critical), Zon Kuning (semi-critical) or Zon Hijau (non-critical).',
    cases: [
      ['60-year-old man, chest pain for 30 minutes, sweaty and pale. HR 110, BP 85/50.', 'red'],
      ['25-year-old woman twisted her ankle playing futsal. Walks in limping. Vital signs normal.', 'green'],
      ['8-year-old with asthma. Speaks in phrases, RR 36, SpO₂ 93% on air, alert.', 'yellow'],
      ['35-year-old man fell 3 metres from a ladder. GCS 15, vital signs normal, deformed forearm, back pain.', 'yellow'],
      ['70-year-old woman found unresponsive. GCS 6, snoring respiration.', 'red'],
      ['30-year-old woman, fever and runny nose for 3 days, eating and drinking. T 37.9 °C, other vital signs normal.', 'green'],
      ['45-year-old man, known epilepsy, still fitting on arrival after 10 minutes.', 'red'],
      ['65-year-old man unable to pass urine since morning, severe suprapubic pain. HR 96, BP 150/90.', 'yellow'],
    ],
  },
  {
    id: 'dengue', title: 'Day 5 of fever', ecg: 'stach', c0: 58, drift: 1.2,
    stem: 'Cik Mei Ling, 26, 55 kg. Fever for 5 days, afebrile since last night. Now vomiting, abdominal pain and too weak to walk. Triage: HR 118, BP 100/85, T 36.9 °C. NS1 positive at the clinic on day 2.',
    bad: { hr: 152, sbp: 68, dbp: 58, rr: 32, spo2: 90, t: 36.2, gcs: 10 }, good: { hr: 94, sbp: 106, dbp: 68, rr: 20, spo2: 98, t: 36.8, gcs: 15 },
    acts: [
      ['mon', 'A', 'Monitor + vital signs', '', { p: 1, by: 5 }],
      ['hx', 'A', 'History', '', { p: 1, r: 'Day 5 of illness. Vomited six times today, constant abdominal pain, very lethargic. Last passed urine 10 hours ago. No bleeding noticed. Several dengue cases on her street.' }],
      ['exam', 'A', 'Examine', 'Perfusion, abdomen, chest', { p: 2, by: 10, r: 'Cold hands, CRT 3 s, pulse pressure 15 mmHg. Tender right upper abdomen, liver 3 cm. Reduced air entry right base. No petechiae or gum bleeding.' }],
      ['fbc', 'I', 'Urgent FBC (HCT)', '', { p: 2, by: 10, r: 'HCT 48% (was 38% on day 3). Platelets 32. WCC 2.1.' }],
      ['bloods', 'I', 'Renal, LFT, glucose, VBG, GXM', '', { p: 2, iv: 1, r: 'AST 480, ALT 310, lactate 3.8, glucose 4.4, creatinine 96.' }],
      ['usg', 'I', 'Bedside ultrasound', '', { p: 1, r: 'Gallbladder wall oedema, small right pleural effusion, ascites.' }],
      ['hct2', 'I', 'Repeat HCT after fluid', '', { p: 2, need: 'fluid', needMsg: 'She has not had any fluid yet.', r: 'Three hours on: HR 128, BP 85/70, abdomen distended. HCT has FALLEN from 48% to 36%.' }],
      ['iv', 'T', 'IV access', '', { p: 1, by: 8 }],
      ['fluid', 'T', 'Crystalloid 5–10 ml/kg over 1 h', 'Then reassess', { p: 4, by: 15, iv: 1, e: 18, d: 0.5, r: 'Fluid running. Pulse volume improving.' }],
      ['bolus', 'T', '20 ml/kg bolus ×2, fast', '', { w: 'Large fast boluses in compensated shock — risk of fluid overload', iv: 1, e: 6, d: 0.8 }],
      ['plt', 'T', 'Platelet transfusion', 'For a count of 32', { w: 'Prophylactic platelet transfusion — not indicated', iv: 1 }],
      ['nsaid', 'T', 'Ibuprofen', 'For the abdominal pain', { c: 'NSAID given in dengue', e: -12 }],
      ['im', 'T', 'IM tramadol', '', { c: 'Intramuscular injection in dengue with platelets 32', e: -5 }],
      ['steroid', 'T', 'IV dexamethasone', '', { w: 'Steroids in dengue — no benefit' }],
      ['chart', 'T', 'Strict I/O + hourly vital signs', 'Dengue monitoring chart', { p: 2 }],
      ['o2', 'T', 'Oxygen', '', { p: 1 }],
      ['prbc', 'T', 'Packed cells 5–10 ml/kg', '', { p: 3, iv: 1, need: 'hct2', needMsg: 'What is the indication? You have no repeat HCT.', e: 12, d: 0.6, r: 'Blood running. HR settling.' }],
      ['senior', 'C', 'Inform MO / specialist', '', { p: 2, by: 15 }],
      ['notify', 'C', 'Notify the health office', 'Within 24 hours', { p: 1 }],
      ['hdu', 'C', 'Request HDU / ICU bed', '', { p: 2 }],
    ],
    vivas: [
      { on: 'exam', q: 'MO: "Which phase is she in? What warning signs does she have, and how do you classify her?"', max: 5, rub: [
        ['Critical phase', 'critical'], ['Abdominal pain', 'abdominal pain|abdo'], ['Persistent vomiting', 'vomit'], ['Lethargy', 'letharg'], ['Rising HCT with falling platelets', 'h(a)?ematocrit|hct|platelet'], ['Narrow pulse pressure', 'pulse pressure|narrow'],
        ['Compensated shock', 'compensated'], ['Severe dengue / dengue shock syndrome', 'severe dengue|shock syndrome|\\bdss\\b|dengue shock']] },
      { on: 'hct2', q: 'Specialist: "Her HCT has dropped from 48 to 36 but she looks worse — HR 128, BP 85/70, tense abdomen. What does that mean and what will you do?"', max: 4, rub: [
        ['Significant / occult bleeding', 'bleed|h(a)?emorrhage'], ['Transfuse packed cells / fresh whole blood', 'packed cell|prbc|whole blood|transfus|blood'], ['5–10 ml/kg', '5.{0,6}10|ml ?/ ?kg'], ['ABCS: acidosis, bleeding, calcium, sugar', 'abcs|acidosis|calcium|sugar|glucose'], ['Escalate to ICU / specialist', 'icu|hdu|intensive|consultant'], ['Look for the source', 'gastro|mel(a)?ena|source|\\bgi\\b']] }],
    plan: [['HDU/ICU with hourly monitoring and HCT-guided fluids', 1], ['General ward with 4-hourly observations', 0], ['Discharge with a dengue card, review tomorrow', -1], ['Observe in Zon Hijau and repeat FBC in 6 hours', -1]],
  },
];

/* ---------- investigation results shown as raw material (ECG, lab sheets, films) and the questions that ask for an interpretation ---------- */
(() => {
  const S = id => EXAM.find(s => s.id === id);
  const M = (sid, aid, r, m) => { const o = S(sid).acts.find(a => a[0] === aid)[4]; o.r = r; o.m = m; };
  const V = (sid, v) => S(sid).vivas.push(Object.assign({ secs: 60 }, v));
  const lab = (title, rows, note) => ({ k: 'lab', title, rows, note });
  const FILM = 'Film is up on the viewer.', SHEET = 'Results are back — on the results tray.';

  M('stemi', 'ecg', '12-lead ECG recorded.', { k: 'ecg', v: 'inferior' });
  M('stemi', 'rv', 'Right-sided and posterior leads recorded.', { k: 'ecg', v: 'rv' });
  M('stemi', 'cxr', FILM, { k: 'xr', v: 'chest' });
  M('stemi', 'bloods', SHEET, lab('Bloods', [['Haemoglobin', '14.1', 'g/dL', '13.0–17.0'], ['White cells', '11.2', '×10⁹/L', '4.0–11.0'], ['Platelets', '262', '×10⁹/L', '150–400'], ['Sodium', '138', 'mmol/L', '135–145'], ['Potassium', '4.4', 'mmol/L', '3.5–5.0'], ['Urea', '6.1', 'mmol/L', '2.5–7.1'], ['Creatinine', '98', 'µmol/L', '60–110'], ['Glucose (random)', '13.2', 'mmol/L', '3.9–7.8'], ['INR', '1.0', '', '0.8–1.2'], ['Troponin', 'pending', '', '']], 'Troponin will take about 1 hour.'));
  S('stemi').vivas[0].show = 'ecg';
  V('stemi', { on: 'rv', show: 'rv', q: 'MO: "What do these extra leads show, and how does that change what you give him?"', max: 3, rub: [['ST elevation in V4R', 'v4r|st.?elev|right.?sided'], ['Right ventricular infarction', 'right ventric|\\brv\\b'], ['No posterior ST elevation', 'posterior|v7|v8|v9'], ['Avoid nitrates / diuretics / opioid excess', 'nitrate|gtn|diuretic|frusemide|avoid'], ['Preload dependent — give fluid', 'preload|fluid|bolus|saline']] });

  M('trauma', 'bloods', SHEET, lab('Venous blood gas + FBC', [['pH', '7.18', '', '7.35–7.45'], ['pCO₂', '38', 'mmHg', '35–45'], ['HCO₃', '14', 'mmol/L', '22–26'], ['Base excess', '−12', 'mmol/L', '−2 to +2'], ['Lactate', '6.8', 'mmol/L', '< 2.0'], ['Haemoglobin', '9.4', 'g/dL', '13.0–17.0'], ['Platelets', '188', '×10⁹/L', '150–400'], ['INR', '1.5', '', '0.8–1.2']], 'Group and crossmatch sent: 6 units.'));
  M('trauma', 'cxr', FILM, { k: 'xr', v: 'chest', trauma: 1 });
  M('trauma', 'pelx', FILM, { k: 'xr', v: 'pelvis' });
  V('trauma', { on: 'pelx', show: 'pelx', q: 'Orthopaedic MO: "Read this pelvic film for me. What does it mean for him?"', max: 3, rub: [['Widened pubic symphysis (diastasis)', 'symphysis|diastasis|widen'], ['Open-book / AP compression injury', 'open.?book|ap compression|apc'], ['Sacroiliac joint disruption', 'sacro.?iliac|\\bsi\\b|si joint'], ['Major pelvic bleeding / unstable', 'bleed|h(a)?emorrhage|unstable|shock'], ['Binder / close the ring', 'binder|close|sheet']] });

  M('sepsis', 'gluc', SHEET, lab('Point-of-care', [['Capillary glucose', '19.4', 'mmol/L', '3.9–7.8'], ['Blood ketones', '0.4', 'mmol/L', '< 0.6']]));
  M('sepsis', 'lact', SHEET, lab('Venous blood gas', [['pH', '7.29', '', '7.35–7.45'], ['pCO₂', '30', 'mmHg', '35–45'], ['HCO₃', '16', 'mmol/L', '22–26'], ['Base excess', '−9', 'mmol/L', '−2 to +2'], ['Lactate', '4.6', 'mmol/L', '< 2.0']]));
  M('sepsis', 'urine', SHEET, lab('Urine dipstick', [['Leucocytes', '3+', '', 'negative'], ['Nitrite', 'positive', '', 'negative'], ['Blood', '2+', '', 'negative'], ['Protein', '1+', '', 'negative'], ['Glucose', '2+', '', 'negative'], ['Ketones', 'negative', '', 'negative']], 'Urine sent for culture.'));
  M('sepsis', 'bloods', SHEET, lab('Bloods', [['Haemoglobin', '11.8', 'g/dL', '12.0–15.0'], ['White cells', '22.4', '×10⁹/L', '4.0–11.0'], ['Platelets', '98', '×10⁹/L', '150–400'], ['Sodium', '134', 'mmol/L', '135–145'], ['Potassium', '4.9', 'mmol/L', '3.5–5.0'], ['Urea', '14.2', 'mmol/L', '2.5–7.1'], ['Creatinine', '210', 'µmol/L', '45–90'], ['Bilirubin', '22', 'µmol/L', '< 21'], ['ALT', '48', 'U/L', '< 40'], ['CRP', '280', 'mg/L', '< 5']]));
  M('sepsis', 'cxr', FILM, { k: 'xr', v: 'chest' });
  V('sepsis', { on: 'bloods', show: 'bloods', q: 'MO: "Go through these bloods for me. Which organs are in trouble?"', max: 3, rub: [['Leucocytosis / raised CRP — infection', 'white|wcc|wbc|twc|leu[ck]ocyt|crp|infect'], ['Thrombocytopenia', 'platelet|thrombocytop'], ['Acute kidney injury', 'creatinine|urea|kidney|renal|aki'], ['Liver / bilirubin mildly raised', 'bilirubin|liver|alt'], ['Organ dysfunction = sepsis / SOFA', 'organ|sofa|dysfunction']] });

  M('nf', 'gluc', SHEET, lab('Point-of-care', [['Capillary glucose', '24.8', 'mmol/L', '3.9–7.8'], ['Blood ketones', '3.1', 'mmol/L', '< 0.6']]));
  M('nf', 'bloods', SHEET, lab('Bloods', [['Haemoglobin', '10.8', 'g/dL', '13.0–17.0'], ['White cells', '26.0', '×10⁹/L', '4.0–11.0'], ['Platelets', '182', '×10⁹/L', '150–400'], ['Sodium', '128', 'mmol/L', '135–145'], ['Potassium', '5.2', 'mmol/L', '3.5–5.0'], ['Urea', '16.0', 'mmol/L', '2.5–7.1'], ['Creatinine', '190', 'µmol/L', '60–110'], ['Glucose', '24.0', 'mmol/L', '3.9–7.8'], ['CRP', '310', 'mg/L', '< 5'], ['Creatine kinase', '2400', 'U/L', '< 200']]));
  M('nf', 'vbg', SHEET, lab('Venous blood gas', [['pH', '7.21', '', '7.35–7.45'], ['pCO₂', '26', 'mmHg', '35–45'], ['HCO₃', '12', 'mmol/L', '22–26'], ['Lactate', '4.2', 'mmol/L', '< 2.0']]));
  M('nf', 'xr', FILM, { k: 'xr', v: 'leg' });
  S('nf').vivas[1].show = 'bloods';
  V('nf', { on: 'xr', show: 'xr', q: 'MO: "What do you see on this film, and would a normal film reassure you?"', max: 2, rub: [['Gas in the soft tissues', 'gas|air|emphysema|lucen'], ['Along the fascial / tissue planes', 'plane|fascia|soft tissue'], ['No fracture / bone intact', 'no fracture|bone|intact|osteomyel'], ['A normal film does not exclude it', 'not (exclude|rule|reassur)|does ?n.?t|no[,.]|cannot|clinical']] });

  M('ugib', 'bloods', SHEET, lab('Bloods', [['Haemoglobin', '6.1', 'g/dL', '13.0–17.0'], ['White cells', '9.8', '×10⁹/L', '4.0–11.0'], ['Platelets', '58', '×10⁹/L', '150–400'], ['INR', '2.1', '', '0.8–1.2'], ['APTT', '48', 's', '25–35'], ['Urea', '18.0', 'mmol/L', '2.5–7.1'], ['Creatinine', '88', 'µmol/L', '60–110'], ['Bilirubin', '86', 'µmol/L', '< 21'], ['Albumin', '24', 'g/L', '35–50'], ['ALT', '62', 'U/L', '< 40']], 'Group and crossmatch sent: 6 units.'));
  M('ugib', 'vbg', SHEET, lab('Venous blood gas', [['pH', '7.24', '', '7.35–7.45'], ['HCO₃', '15', 'mmol/L', '22–26'], ['Lactate', '6.2', 'mmol/L', '< 2.0']]));
  S('ugib').vivas[0].show = 'bloods';
  V('ugib', { on: 'bloods', show: 'bloods', q: 'MO: "Interpret these results for me. What do they tell you about him?"', max: 3, rub: [['Severe anaemia', 'an(a)?emi|h(a)?emoglobin|\\bhb\\b'], ['Thrombocytopenia', 'platelet|thrombocytop'], ['Coagulopathy (INR, APTT)', 'inr|aptt|coagulopath|clotting'], ['Raised urea with normal creatinine — upper GI bleed', 'urea'], ['Chronic liver disease (bilirubin, albumin)', 'bilirubin|albumin|liver|cirrho']] });

  M('dengue', 'fbc', SHEET, lab('Full blood count', [['Haematocrit', '48', '%', '36–46'], ['Haemoglobin', '15.8', 'g/dL', '12.0–15.0'], ['Platelets', '32', '×10⁹/L', '150–400'], ['White cells', '2.1', '×10⁹/L', '4.0–11.0']], 'Clinic FBC on day 3: HCT 38%, platelets 96, white cells 3.4.'));
  M('dengue', 'bloods', SHEET, lab('Bloods', [['AST', '480', 'U/L', '< 40'], ['ALT', '310', 'U/L', '< 40'], ['Albumin', '30', 'g/L', '35–50'], ['Creatinine', '96', 'µmol/L', '45–90'], ['Glucose', '4.4', 'mmol/L', '3.9–7.8'], ['Lactate', '3.8', 'mmol/L', '< 2.0'], ['HCO₃', '18', 'mmol/L', '22–26']], 'Group and crossmatch sent.'));
  M('dengue', 'hct2', 'Three hours on: HR 128, BP 85/70, abdomen more distended. Repeat FBC is back.', lab('Repeat full blood count', [['Haematocrit', '36', '%', '36–46'], ['Haemoglobin', '11.6', 'g/dL', '12.0–15.0'], ['Platelets', '28', '×10⁹/L', '150–400']], 'Previous HCT 48% three hours ago.'));
  S('dengue').vivas[1].show = 'hct2';
  V('dengue', { on: 'fbc', show: 'fbc', q: 'MO: "Interpret this full blood count against the one from the clinic."', max: 3, rub: [['Rising haematocrit / haemoconcentration', 'h(a)?ematocrit|hct|h(a)?emoconcentrat'], ['Rise of 20% or more from baseline', '20|baseline|rise|increas'], ['Thrombocytopenia, falling fast', 'platelet|thrombocytop'], ['Leucopenia', 'white|wcc|leu[ck]open'], ['Plasma leakage — critical phase', 'leak|critical']] });
})();
