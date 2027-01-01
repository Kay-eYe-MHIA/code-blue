# Code Blue — Zon Merah ACLS Simulator

A real-time ACLS training game set in the Red Zone of a fictional Malaysian
government hospital emergency department. You are the MO leading the code.

- **Code Blue** — 8 live cases (VF, PEA, SVT, heart block, unstable VT, a three-rhythm megacode) with a
  sweeping ECG monitor, defibrillator/pacer, drugs, reversible causes, team interruptions and a scored debrief.
- **Latihan CPR** — 30:2 tap-to-the-beat drill.
- **Cabaran ECG** — 10-strip rhythm recognition quiz.

Open `index.html` in a browser. No build step, no dependencies.

Educational simulation only. The hospital, staff and patients are fictional and the game is not
affiliated with KKM. Follow current AHA/NCORT guidelines and local protocols.

## HO assessment (Penilaian HO)

A PIN-protected, timed assessment (default 60 minutes) built from live simulated patients rather than a question paper:
STEMI, polytrauma with tension pneumothorax, septic shock, necrotising fasciitis, severe upper GI bleed, dengue,
plus a rapid triage counter. Each patient has a running clock, a live monitor and vital signs that improve or
deteriorate with the candidate's orders (Assess / Investigate / Treat / Call & plan). The MO or specialist interrupts
with questions that are answered by typing or by voice.

- Settings are at the top of `exam-data.js`: `EXAM_ACCESS` (candidate PIN), `EXAM_PIN` (assessor PIN), `EXAM_MIN`, `STATION_SECS`.
- Marks: correct actions (half marks if late), spoken/typed answers against key points, disposition and patient outcome.
  Dangerous actions are recorded as critical errors.
- The assessor sheet (PIN) shows the timed action list for every patient, missed key actions and every answer, and lets marks be adjusted.
- Attempts are stored in the browser of the device used.
- Copy/print/context menu are blocked, leaving the window is logged, and the candidate's name is watermarked.
  These are deterrents only: a web page cannot stop a phone camera, and the PINs and marking scheme are in the page source.

### Results to interpret

In the assessment, investigations come back as raw material, not as a report: a drawn 12-lead ECG, laboratory
sheets without abnormal flags, and schematic radiographs (`exam-media.js`). They open enlarged on a tap, stay on a
results tray, and the senior asks the candidate to interpret them. The ECGs and films are illustrations generated
by the page, not real patient recordings.

## Staff voices

Team members speak their lines aloud (`vox.js`, clips in `audio/`). The clips were generated with ElevenLabs using
Malaysian-accent voices, one per character. Lines containing changing numbers use a generic spoken version.
"Sound: off" on the home screen silences them.
