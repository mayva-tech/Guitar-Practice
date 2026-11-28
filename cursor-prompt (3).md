# Build: "Guitar Practice Session + Pitch Trainer" web app

You are building a single-page web app for guitar practice. It has two parts:
1. **Practice session**: a 30-minute guided routine with a block timer, a metronome, a clean-rep tempo tracker and a session log.
2. **Pitch trainer**: ear training where the user hears a key, then a mystery note or phrase, and names each note by its scale step (1–7, Do–Ti). A clickable fretboard map goes with it.

The sound, colours and fretboard look are already final. **Copy every code block marked VERBATIM exactly as written.** Don't refactor, rename, "improve", round or re-tune anything inside them. Wherever you are unsure, the VERBATIM blocks win over your own judgement.

---

## 0. Tech constraints

- Plain HTML + CSS + vanilla JavaScript (ES2020). No framework, no UI library, no audio library, no Tone.js, no samples. All sound is synthesized with the Web Audio API exactly as given.
- Files: `index.html`, `styles.css`, `audio.js`, `trainer.js`, `session.js`. Load them as plain `<script>` tags at the end of `<body>`, or as ES modules if you prefer. Behaviour must be identical either way.
- Fonts (Google Fonts): **Big Shoulders Display** 700/800 for headings and big numbers, **Inter** 400/500/600 for everything else.
- Must work at 360 px width and up, and in light and dark mode (`prefers-color-scheme`), plus forced `data-theme="light"|"dark"` on `<html>`.
- `localStorage` is used only for conveniences, always wrapped in try/catch. The app must work if storage throws.
- Create the AudioContext lazily, on the first user click or keypress (browser autoplay rules). Call `resume()` if it is suspended.

---

## 1. Colour and type tokens (VERBATIM)

```css
:root{color-scheme:light dark;
--bg:light-dark(#fbfaf8,#141011);--ink:light-dark(#1b1515,#f1ebe6);--mut:light-dark(#6b605b,#a99c95);
--cherry:light-dark(#8f1a2e,#5e1120);--tob:light-dark(#5b3b24,#d1ab86);--line:light-dark(#e7dfd8,#2e2527);
--panel:light-dark(#ffffff,#1d1718);--led:#ffc400;--on:#fff7f2}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(28px,4vw,64px) max(5vw,16px)}
.wrap{max-width:1240px;margin:0 auto}
h1,h2,h3,.big{font-family:"Big Shoulders Display",Impact,sans-serif;line-height:1.05;text-wrap:balance;margin:0}
h1{font-size:clamp(32px,4.5vw,48px)}h2{font-size:clamp(26px,3vw,34px)}h3{font-size:24px}
```

Roles:
- **Cherry** `--cherry` is the dominant colour. It is the full-width header band and the primary buttons.
- **Tobacco brown** `--tob` is the support colour. It is the fretboard wood tint, the step-number dots, the filled home-note dot and the correct-answer text.
- **Pilot-light yellow** `--led` `#ffc400` is the only accent. It is the metronome LEDs, the "clean rep" button, correct answer slots and the notes that light up on the fretboard.
- Error / miss text uses `--cherry` in light mode and `#e8667b` in dark mode.
- Don't add any other hues. No gradients except the ones in the VERBATIM CSS.

---

## 2. Sound engine (VERBATIM): this is the guitar tone

The plucked-string tone is a **Karplus-Strong** synthesis. These exact parameters give it its character:
- 1.8 s buffer
- noise burst pre-smoothed by averaging consecutive samples (softer, rounder attack)
- feedback 0.997 below 500 Hz and 0.994 above (high notes die faster, like real strings)
- 200 ms linear fade at the tail
- one cached buffer per MIDI note

Copy this into `audio.js` unchanged:

```js
let EA=null;const cache={};let live=[];
function ea(){try{if(!EA)EA=new (window.AudioContext||window.webkitAudioContext)();if(EA.state==='suspended')EA.resume();return true}catch(e){return false}}
function buf(m){if(cache[m])return cache[m];const sr=EA.sampleRate,f=440*2**((m-69)/12),len=Math.floor(sr*1.8),b=EA.createBuffer(1,len,sr),d=b.getChannelData(0),N=Math.max(2,Math.round(sr/f)),r=new Float32Array(N);
 let pv=0;for(let i=0;i<N;i++){const x=Math.random()*2-1;r[i]=(x+pv)/2;pv=x}
 let p=0;const k=f>500?0.994:0.997;for(let i=0;i<len;i++){const nx=p+1===N?0:p+1,v=r[p];d[i]=v;r[p]=k*0.5*(v+r[nx]);p=nx}
 const fd=Math.floor(sr*0.2);for(let i=0;i<fd;i++)d[len-1-i]*=i/fd;return cache[m]=b}
function pl(m,t,v){const s=EA.createBufferSource(),g=EA.createGain();s.buffer=buf(m);g.gain.value=v;s.connect(g);g.connect(EA.destination);s.start(t);live.push(s);s.onended=()=>{live=live.filter(x=>x!==s)}}
function hush(){live.forEach(s=>{try{s.stop()}catch(e){}});live=[]}
function cadence(t){const R=T();[[R-12,R,R+4,R+7],[R-7,R,R+5,R+9],[R-5,R-1,R+2,R+7],[R-12,R,R+4,R+7]].forEach((c,i)=>c.forEach((m,j)=>pl(m,t+i*0.65+j*0.03,0.2)));return t+4*0.65+0.45}
function melody(ms,t){ms.forEach((m,i)=>pl(m,t+i*0.75,0.42));return t+ms.length*0.75}
function now(){return EA.currentTime+0.05}
```

Fixed musical constants (don't change):

| Item | Value |
|---|---|
| Tonic MIDI note | `T() = 52 + ((keyPitchClass - 4 + 12) % 12)`, so the home note is always between E3 (52) and D♯4 (63) |
| Key cue | I – IV – V – I, 4-note voicings as in `cadence()`, strummed with 30 ms between strings, 0.65 s per chord, gain 0.2 per note, then 0.45 s of silence |
| Melody notes | 0.75 s apart, gain 0.42 |
| Tapped note (answer button or fret) | `pl(m, now(), 0.42)` |
| "Hear the key" button | cadence, then the tonic alone at gain 0.42 |
| After a wrong answer | `hush()`, then replay the correct melody 0.3 s later |

### Metronome and chime (VERBATIM; sine "click", not the pluck)

```js
function tone(t,f,peak,len){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+0.003);g.gain.exponentialRampToValueAtTime(0.0001,t+len);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len+0.02)}
function sched(){while(nextT<ac.currentTime+0.12){const a=beat%4===0;tone(nextT,a?1600:1000,a?0.6:0.35,0.05);queue.push({t:nextT,b:beat%4});nextT+=60/S[cur].bpm;beat++}}
function chime(){if(!ac)return;const t=ac.currentTime+0.02;tone(t,660,0.4,0.5);tone(t+0.18,990,0.35,0.7)}
```

The metronome uses a look-ahead scheduler: `setInterval(sched, 25)`, scheduling 120 ms ahead. Start with `nextT = ac.currentTime + 0.06`. The 4 LEDs are driven from the `queue` in `requestAnimationFrame`. The lit LED turns off after 110 ms, and the beat-1 LED is white instead of yellow. `ac` can be the same AudioContext as `EA`.

---

## 3. Music theory helpers (VERBATIM)

```js
const MAJ=[0,2,4,5,7,9,11],SOL=['Do','Re','Mi','Fa','Sol','La','Ti','Do'];
const KEYS=[['C',0,'C D E F G A B'],['G',7,'G A B C D E F♯'],['D',2,'D E F♯ G A B C♯'],['A',9,'A B C♯ D E F♯ G♯'],['E',4,'E F♯ G♯ A B C♯ D♯'],['B',11,'B C♯ D♯ E F♯ G♯ A♯'],
 ['F',5,'F G A B♭ C D E'],['B♭',10,'B♭ C D E♭ F G A'],['E♭',3,'E♭ F G A♭ B♭ C D'],['A♭',8,'A♭ B♭ C D♭ E♭ F G'],['D♭',1,'D♭ E♭ F G♭ A♭ B♭ C']];
const CS=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'],CF=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const STR=[['e',64,1],['B',59,1.4],['G',55,1.8],['D',50,2.4],['A',45,3],['E',40,3.6]],FR=15;
const K=()=>KEYS[st.key],T=()=>52+((K()[1]-4+12)%12),flat=()=>/♭/.test(K()[0])||K()[0]==='F';
const semi=d=>d===8?12:MAJ[d-1],norm=d=>d===8?1:d;
const relOf=m=>((m-T())%12+12)%12;
const degOf=m=>{const i=MAJ.indexOf(relOf(m));return i<0?-1:i+1};
const nameOf=m=>{const d=degOf(m);return d>0?K()[2].split(' ')[d-1]:(flat()?CF:CS)[m%12]};
```

`STR` = [string name, open-string MIDI note, **string line thickness in px**]. The high e string is on top, as in tab. The third value sets the drawn gauge of each string, so keep it.

---

## 4. Fretboard look (VERBATIM CSS + render)

```css
.fbwrap{overflow-x:auto;padding-bottom:6px}
.fb{display:grid;grid-template-columns:32px repeat(16,minmax(40px,1fr));min-width:700px;background:color-mix(in srgb,var(--tob) 14%,var(--panel));border-radius:10px;padding:6px 0}
.fb .sn{display:grid;place-items:center;font:600 13px Inter,sans-serif;color:var(--mut)}
.fc{min-height:44px;padding:0;border:0;border-radius:0;border-right:2px solid color-mix(in srgb,var(--mut) 55%,transparent);display:grid;place-items:center;
 background:linear-gradient(to bottom,transparent calc(50% - var(--sw)/2),var(--mut) calc(50% - var(--sw)/2),var(--mut) calc(50% + var(--sw)/2),transparent calc(50% + var(--sw)/2))}
.fc.f0{border-right:5px solid var(--ink);background:none}
.fc:focus-visible{outline:3px solid var(--led);outline-offset:-3px}
.dt{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font:600 13px Inter,sans-serif;background:var(--panel);border:1.5px solid var(--tob);color:var(--tob)}
.dt.r{background:var(--tob);color:var(--panel)}
.dt.hit{background:var(--led);border-color:var(--led);color:#2a1d00;box-shadow:0 0 0 3px color-mix(in srgb,var(--led) 35%,transparent)}
.dt.flash{animation:fl .35s ease-out}
@keyframes fl{from{transform:scale(1.35)}to{transform:scale(1)}}
.fn{text-align:center;font-size:13px;color:var(--mut);padding-top:4px}
.fn.in{color:var(--ink);font-weight:600}
@media(prefers-reduced-motion:reduce){.dt.flash{animation:none}}
```

How it reads:
- 6 rows (e, B, G, D, A, E) × 17 columns: a string-name column, then frets 0–15.
- Each cell is a `<button class="fc">`. Its string is a horizontal line drawn by the gradient, with thickness `--sw` taken from `STR[i][2]`.
- The right border of each cell is the fret wire. Fret 0 is the nut: 5 px, ink colour, no string line.
- Notes in the key show a 30 px dot labelled with the step number, the note name, or nothing, depending on the "Show" selector.
- The home note (step 1) is a filled tobacco dot.
- After an answer, the question's notes turn yellow (`.hit`), labelled with their play order (1, 2, 3…).
- Tapping any cell plays it and gives a 0.35 s scale "flash".
- The fret numbers row is bold ink at frets 3, 5, 7, 9, 12 and 15; the rest are muted.
- Aria label on each cell: `"<string> string fret <n>, <note name>[, step <d>]"`.

```js
function flash(m){document.querySelectorAll('#eFb2 .fc[data-m="'+m+'"] .dt').forEach(d=>{d.classList.remove('flash');void d.offsetWidth;d.classList.add('flash')})}
function renderFb(){const hit={};st.hits.forEach((m,i)=>{const p=posOf(m);if(p){const k=p.s+','+p.f;(hit[k]=hit[k]||[]).push(i+1)}});
 let h='';STR.forEach((s,i)=>{h+='<div class="sn">'+s[0]+'</div>';for(let f=0;f<=FR;f++){const m=s[1]+f,d=degOf(m),k=i+','+f,hh=hit[k];
  const lab=hh?hh.join(','):st.lab==='deg'?(d>0?d:''):st.lab==='name'?(d>0?nameOf(m):''):'';
  const dot=hh||(d>0&&st.lab!=='none')?'<span class="dt'+(hh?' hit':d===1?' r':'')+'">'+lab+'</span>':'';
  h+='<button class="fc'+(f===0?' f0':'')+'" style="--sw:'+s[2]+'px" data-m="'+m+'" aria-label="'+s[0]+' string fret '+f+', '+nameOf(m)+(d>0?', step '+d:'')+'">'+dot+'</button>'}});
 h+='<div></div>';for(let f=0;f<=FR;f++)h+='<div class="fn'+([3,5,7,9,12,15].includes(f)?' in':'')+'">'+f+'</div>';$('eFb2').innerHTML=h}
```

### Fingering position and tab (VERBATIM)

Questions are shown in one hand position anchored on the tonic. The tonic goes on the D string if it fits within fret 9, otherwise on the G string. The box spans from 1 fret below to 3 frets above the tonic.

```js
function tonicPos(){const R=T();return R-50<=9?{s:3,f:R-50}:{s:2,f:R-55}}
function posOf(m){const tp=tonicPos(),lo=Math.max(0,tp.f-1),hi=tp.f+3,order=[];for(let i=tp.s;i>=0;i--)order.push(i);for(let i=tp.s+1;i<6;i++)order.push(i);
 for(const i of order){const f=m-STR[i][1];if(f>=lo&&f<=hi)return{s:i,f}}
 let b=null;STR.forEach((s,i)=>{const f=m-s[1];if(f>=0&&f<=FR&&(!b||Math.abs(f-tp.f)<Math.abs(b.f-tp.f)))b={s:i,f}});return b}
function tab(ms){const L=STR.map(s=>s[0]+'|-');ms.forEach(m=>{const p=posOf(m);STR.forEach((s,i)=>{L[i]+=(p&&p.s===i?String(p.f).padStart(2,'-'):'--')+'-'})});return L.join('\n')}
```

---

## 5. Pitch trainer behaviour

**Levels (VERBATIM)**

```js
const ALL=[1,2,3,4,5,6,7,8];
const LV=[
 {n:'1 and 5',deg:[1,5],len:1},
 {n:'1, 3, 5',deg:[1,3,5],len:1},
 {n:'Steps 1–5',deg:[1,2,3,4,5],len:1},
 {n:'Whole scale',deg:ALL,len:1},
 {n:'3-note phrases',deg:[1,2,3,4,5],len:3,s1:true},
 {n:'4-note phrases',deg:ALL,len:4},
 {n:'5 notes, new key each time',deg:ALL,len:5,rk:true}];
```

**Question generation (VERBATIM)**
- Single notes never repeat the previous note.
- Phrases start on 1 (if `s1` is set), otherwise on 1, 3 or 5.
- Each next note is a different step, at most 3 steps away from the previous one.

```js
function genQ(){const L=LV[st.lv];let ds=[];
 if(L.len===1){let d;do{d=rnd(L.deg)}while(st.q&&st.q.d.length===1&&d===st.q.d[0]&&L.deg.length>1);ds=[d]}
 else{let p=L.s1?1:rnd([1,3,5].filter(x=>L.deg.includes(x)));ds=[p];while(ds.length<L.len){const c=L.deg.filter(d=>d!==p&&Math.abs(d-p)<=3);p=rnd(c.length?c:L.deg);ds.push(p)}}
 return{d:ds,m:ds.map(d=>T()+semi(d))}}
```

**Flow**
1. **New question (N)**:
   - In level 7, or when Key = "Random each question", pick a random key first.
   - `hush()`.
   - If "Play the key before every question" is checked, or the key just changed, or after 2 misses in a row: play `cadence()`, then the melody. Otherwise play only the melody.
2. **Tap mode**: the user answers with the step buttons, number keys 1–8, or by tapping a fret (`degOf(m)` is used; a non-scale note counts as wrong and shows ✗).
   - Answer slots fill left to right. Step 8 and step 1 count as the same answer.
   - Undo removes the last answer (it only shows for phrases).
   - When all slots are filled, the answer is graded.
3. **Guitar mode**: the user plays it on the guitar, then presses Reveal. Reveal shows the answer, the tab and the yellow fretboard notes, and replays the melody. Then the user presses "I got it" or "I missed it".
4. **Feedback text**:
   - Right: `Right: 1 (Do, G) → 3 (Mi, B).` in tobacco.
   - Wrong: `It was … Listen again.` in cherry, and the correct melody replays.
   - Slots turn yellow (right) or cherry (wrong).
5. **Rules**:
   - **5 right in a row** moves up one level and appends `Five in a row. Up to level N: <name>.`
   - At the top level, it appends a suggestion to turn off the key cue instead.
   - **2 misses in a row** forces the key cue on the next question and appends: `Two misses in a row: you'll hear the key again first. Sing the home note before you answer.`
6. **Replay (R)** replays the melody. **Hear the key (K)** plays the cadence, then the tonic.
7. **Status and stats**:
   - Status line: `Level X of 7 · <name> · key of <K> major`.
   - Stats line: `Streak n/5 · r of t right (p%) this session`.
   - Level buttons above the levels the user has reached yet are muted.
8. **Persistence**: save `{lv, best, key, rand, mode, lab}` under `localStorage` key `gtr-pitch-v1`. Session accuracy is not persisted.
9. **Session log hook**: expose `window.gtrEar()`, which returns `"L<level> · <pct>%"`. The session log saves it in an "Ear" column.

**Layout of the trainer section**
- A band with a light tobacco tint: `color-mix(in srgb,var(--tob) 7%,var(--bg))`.
- Title "Pitch trainer", then a one-paragraph intro.
- Two cards side by side (1fr : 1.3fr), which stack below 960 px.
- **Left card**: status, level buttons, key selector + options, big prompt in Big Shoulders, answer slots (56 px squares), step buttons in a 4-column grid (big number + "Do · G" underneath), action buttons, feedback, tab `<pre>`, stats.
- **Right card**: "Fretboard map", a short explanation, the "Show" selector (steps / note names / nothing), the scrolling fretboard, and the legend line "Filled brown dot = home note (1). High e string on top, as in tab."
- Below the cards: "Working out a real song", 4 columns (2 at ≤960 px, 1 at ≤600 px). Each column has a 2 px tobacco top rule:
  1. Find home
  2. Take short bites
  3. Name the steps
  4. Map it and check (minor-key songs: home is usually step 6, La)

---

## 6. Practice session (top of the page)

- **Header band**: full-width cherry (`--cherry`) with `--on` text, title "Practice session: 30 minutes", and a subtitle with an anchor link "Pitch trainer ↓" in `--led`.
- **Two panels** on the cherry band (`rgba(0,0,0,.2)` fill, `rgba(255,255,255,.14)` border, 16 px radius).
- **Timer panel**:
  - Block number and name.
  - A huge countdown (Big Shoulders, `clamp(72px,11vw,128px)`, tabular numbers).
  - A segmented progress bar: one segment per block, width proportional to minutes, filled in `--led`.
  - Buttons: Start / Pause / Resume (Space), Next block, Restart block.
  - At the end of a block, play `chime()` and auto-advance, paused.
- **Metronome panel**:
  - Huge BPM figure, with −5 / +5 buttons (range 30–200).
  - 4 LEDs (22 px circles; lit = `--led` with a 14 px glow; beat 1 lit = white).
  - Start click (M).
  - "Clean rep" (C, yellow button) and "Mistake or tension" (X).
  - Rule: **3 clean in a row → +5 BPM; 2 misses in a row → −5 BPM**. Each block keeps its own tempo.
- **Blocks** (schedule list with large hanging minutes in cherry, 60 px; the current block is highlighted with a faint cherry gradient):
  1. Finger coordination warm-up, 4 min, 60 BPM
  2. Chord transitions Em ↔ G, 6 min, 60
  3. Key change C → G (shared chords, Am pivot), 6 min, 60
  4. Rock lead phrase (E minor pentatonic), 6 min, 60
  5. Metronome and rhythm, 4 min, 70
  6. Musical application, 4 min, 70

  Each block has a how-to line, 3 steps, an optional tab `<pre>`, a tobacco coaching cue, and a "Switch to this block" button.
- **Session log**:
  - A note textarea, "Save today's session" and "Clear history" (tap twice to confirm).
  - A table of the last 12 sessions: date, BPM per block with the clean-rep count, Ear, and note.
  - Stored under `gtr-practice-log-v1`.
  - Next session, each block starts 5 BPM below its last saved tempo.
- **Footer**: "slow enough to be accurate…", plus the note that this routine is built on general motor-learning principles, not a validated myelin protocol.

> If I paste the original HTML file alongside this prompt, treat it as the source of truth for block texts, tabs and copy. Port it faithfully instead of rewriting.

---

## 7. Acceptance checks (verify before you finish)

1. Press New question at level 1 in G major. You hear 4 soft strummed plucked-string chords (not sine, not piano), a short gap, then one plucked note. The note is G3 (MIDI 55) or D4 (MIDI 62).
2. A note above 500 Hz audibly decays faster than a low note.
3. The metronome click is a short sine blip: 1600 Hz on beat 1, 1000 Hz on the other beats. It does not drift when the tab is busy (look-ahead scheduler).
4. On the fretboard, string lines get visibly thicker from e (top) to E (bottom), the nut is a thick ink bar, and the home-note dots are filled brown. Answered notes glow yellow with order numbers.
5. Light, dark and forced themes all read well. No horizontal page scroll at 360 px (only the fretboard scrolls inside its wrapper).
6. Keyboard: N / R / K / 1–8 for the trainer, Space / M / C / X for the session. Shortcuts are ignored while typing in an input, textarea or select.
7. Zero console errors. The app works with `localStorage` disabled.
