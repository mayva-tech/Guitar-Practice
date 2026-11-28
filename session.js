/* Practice session: timer, metronome UI, blocks, session log */

const S=[
  {
    name:'Finger coordination warm-up',
    min:4,bpm:60,
    how:'Chromatic crawl across four frets. Keep every finger down until it has to move.',
    steps:[
      'Frets 5–8 on each string, 1-2-3-4 then 4-3-2-1.',
      'One note per click. No rushing the transitions.',
      'If a finger buzzes, stay at this tempo.'
    ],
    tab:'e|----------------------------------------\nB|----------------------------------------\nG|----------------------------------------\nD|------------5-6-7-8-8-7-6-5------------\nA|------5-6-7-8----------------8-7-6-5----\nE|5-6-7-8--------------------------------8-7-6-5',
    tip:'Soft fingertips, wrist quiet. Accuracy before speed.'
  },
  {
    name:'Chord transitions Em ↔ G',
    min:6,bpm:60,
    how:'Two shapes only. Land every note on the beat, then mute cleanly.',
    steps:[
      'Em for two bars, G for two bars. Repeat.',
      'Anchor the common fingers; move only what must move.',
      'Count aloud: “one-and-two-and” through the change.'
    ],
    tab:'  Em          G\ne|-0-----------3----\nB|-0-----------0----\nG|-0-----------0----\nD|-2-----------0----\nA|-2-----------2----\nE|-0-----------3----',
    tip:'The change is the practice. Hold the chord only long enough to hear it clean.'
  },
  {
    name:'Key change C → G (shared chords, Am pivot)',
    min:6,bpm:60,
    how:'C – Am – G – Em. Feel how Am bridges the two keys.',
    steps:[
      'One bar each: C, Am, G, Em.',
      'Name the shared tones out loud as you switch.',
      'Keep the right hand even; left hand does the work.'
    ],
    tab:'  C     Am    G     Em\ne|-0-----0-----3-----0--\nB|-1-----1-----0-----0--\nG|-0-----2-----0-----0--\nD|-2-----2-----0-----2--\nA|-3-----0-----2-----2--\nE|-------x-----3-----0--',
    tip:'Am is the hinge. Hear C major melt into G major through that pivot.'
  },
  {
    name:'Rock lead phrase (E minor pentatonic)',
    min:6,bpm:60,
    how:'Box 1 at fret 12. Phrase in fours; leave space.',
    steps:[
      'Learn the lick slowly with the tab below.',
      'Play it twice clean, then rest one bar.',
      'Bend the high G a quarter-tone; keep it in tune.'
    ],
    tab:'e|--------------12-15-12----------------\nB|--------12-15----------15-12----------\nG|--12-14----------------------14-12----\nD|--------------------------------------\nA|--------------------------------------\nE|--------------------------------------',
    tip:'Sing the phrase once before you play it. Fingers follow the ear.'
  },
  {
    name:'Metronome and rhythm',
    min:4,bpm:70,
    how:'Strum muted strings. Subdivide. Own the click.',
    steps:[
      'Downstrokes on every beat for one minute.',
      'Then eighths: down-up, still locked to the click.',
      'Drop out on beat 3 for a bar; come back without drifting.'
    ],
    tab:null,
    tip:'If you rush, lower BPM. The click is the boss.'
  },
  {
    name:'Musical application',
    min:4,bpm:70,
    how:'Pick one loop from today and make it musical — dynamics, rests, a tiny variation.',
    steps:[
      'Choose Em–G or the pentatonic lick.',
      'Play it four times: soft, loud, soft, stop.',
      'End on a held home note and listen to the decay.'
    ],
    tab:null,
    tip:'Practice ends when it sounds like music, not drills.'
  }
];

let cur=0;
let running=false;
let remain=0; // seconds left in current block
let raf=null;
let lastTick=0;
let cleanRow=0,missRowS=0;
let blockClean=[]; // clean counts per block this session
let litLed=-1,ledOffAt=0;

function lsGet(k,fb){
  try{const v=localStorage.getItem(k);return v==null?fb:JSON.parse(v)}catch(e){return fb}
}
function lsSet(k,v){
  try{localStorage.setItem(k,v)}catch(e){}
}

function applyLastTempos(){
  const log=lsGet('gtr-practice-log-v1',[]);
  if(!log.length)return;
  const last=log[0];
  if(!last||!last.bpms)return;
  S.forEach((b,i)=>{
    if(typeof last.bpms[i]==='number'){
      b.bpm=Math.max(30,Math.min(200,last.bpms[i]-5));
    }
  });
}

function fmt(sec){
  sec=Math.max(0,Math.ceil(sec));
  const m=Math.floor(sec/60),s=sec%60;
  return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}

function totalMin(){return S.reduce((a,b)=>a+b.min,0)}

function renderProgress(){
  const el=$('eProg');
  if(!el)return;
  let h='';
  S.forEach((b,i)=>{
    const w=(b.min/totalMin()*100).toFixed(2);
    let fill=0;
    if(i<cur)fill=100;
    else if(i===cur){
      const tot=b.min*60;
      fill=tot?Math.min(100,((tot-remain)/tot)*100):0;
    }
    h+='<div class="seg" style="flex:'+b.min+' 0 0" title="'+b.name+'"><i style="width:'+fill+'%"></i></div>';
  });
  el.innerHTML=h;
}

function renderTimer(){
  const b=S[cur];
  $('eBlockLabel').textContent='Block '+(cur+1)+' of '+S.length+' · '+b.name;
  $('eCount').textContent=fmt(remain);
  $('eStart').textContent=running?'Pause':(remain<b.min*60&&remain>0?'Resume':'Start');
  renderProgress();
  renderBlocks();
}

function renderMet(){
  $('eBpm').textContent=S[cur].bpm;
  for(let i=0;i<4;i++){
    const d=$('led'+i);
    if(!d)continue;
    const on=litLed===i;
    d.classList.toggle('on',on);
    d.classList.toggle('one',on&&i===0);
  }
}

function renderBlocks(){
  const el=$('eBlocks');
  if(!el)return;
  let h='';
  S.forEach((b,i)=>{
    h+='<article class="blk'+(i===cur?' cur':'')+'" id="blk'+i+'">';
    h+='<div class="blk-min">'+b.min+'</div>';
    h+='<div class="blk-body">';
    h+='<h3>'+(i+1)+'. '+b.name+' <span class="bpm-tag">'+b.bpm+' BPM</span></h3>';
    h+='<p class="how">'+b.how+'</p><ol>';
    b.steps.forEach(s=>{h+='<li>'+s+'</li>'});
    h+='</ol>';
    if(b.tab)h+='<pre class="tab">'+b.tab+'</pre>';
    h+='<p class="cue">'+b.tip+'</p>';
    h+='<button type="button" class="ghost switch" data-i="'+i+'">Switch to this block</button>';
    h+='</div></article>';
  });
  el.innerHTML=h;
}

function setBpm(n){
  S[cur].bpm=Math.max(30,Math.min(200,n));
  renderMet();
  renderBlocks();
  if(metOn){/* tempo picks up on next sched tick via S[cur].bpm */}
}

function bumpBpm(d){setBpm(S[cur].bpm+d)}

function cleanRep(){
  cleanRow++;
  missRowS=0;
  blockClean[cur]=(blockClean[cur]||0)+1;
  if(cleanRow>=3){
    cleanRow=0;
    bumpBpm(5);
  }
  flashBtn('eClean');
  renderMet();
}
function mistake(){
  missRowS++;
  cleanRow=0;
  if(missRowS>=2){
    missRowS=0;
    bumpBpm(-5);
  }
  flashBtn('eMistake');
}
function flashBtn(id){
  const el=$(id);
  if(!el)return;
  el.classList.add('flashb');
  setTimeout(()=>el.classList.remove('flashb'),200);
}

function goBlock(i,opts){
  const keepRun=opts&&opts.keepRun;
  cur=Math.max(0,Math.min(S.length-1,i));
  remain=S[cur].min*60;
  cleanRow=0;missRowS=0;
  if(!keepRun){
    running=false;
    lastTick=0;
  }
  renderTimer();
  renderMet();
}

function nextBlock(auto){
  if(cur>=S.length-1){
    running=false;
    remain=0;
    renderTimer();
    $('eBlockLabel').textContent='Session complete';
    return;
  }
  goBlock(cur+1);
  if(auto){
    // auto-advance paused (already paused via goBlock)
  }
}

function tick(ts){
  if(!running){raf=null;return}
  if(!lastTick)lastTick=ts;
  const dt=(ts-lastTick)/1000;
  lastTick=ts;
  remain-=dt;
  if(remain<=0){
    remain=0;
    running=false;
    if(ensureAc())chime();
    renderTimer();
    nextBlock(true);
    return;
  }
  renderTimer();
  raf=requestAnimationFrame(tick);
}

function toggleRun(){
  if(running){
    running=false;
    lastTick=0;
    renderTimer();
    return;
  }
  if(remain<=0)remain=S[cur].min*60;
  running=true;
  lastTick=0;
  ensureAc();
  renderTimer();
  raf=requestAnimationFrame(tick);
}

function restartBlock(){
  remain=S[cur].min*60;
  cleanRow=0;missRowS=0;
  lastTick=0;
  renderTimer();
}

function ledLoop(){
  if(!ac||!metOn){
    if(litLed!==-1){litLed=-1;renderMet()}
    requestAnimationFrame(ledLoop);
    return;
  }
  const t=ac.currentTime;
  while(queue.length&&queue[0].t<=t){
    const ev=queue.shift();
    litLed=ev.b;
    ledOffAt=t+0.11;
  }
  if(litLed!==-1&&t>=ledOffAt)litLed=-1;
  renderMet();
  requestAnimationFrame(ledLoop);
}

function renderLog(){
  const log=lsGet('gtr-practice-log-v1',[]);
  const tb=$('eLogBody');
  if(!tb)return;
  const rows=log.slice(0,12);
  if(!rows.length){
    tb.innerHTML='<tr><td colspan="4" class="empty">No sessions saved yet.</td></tr>';
    return;
  }
  tb.innerHTML=rows.map(r=>{
    const bpms=(r.bpms||[]).map((b,i)=>b+'×'+(r.cleans&&r.cleans[i]?r.cleans[i]:0)).join(' · ');
    return '<tr><td>'+r.date+'</td><td>'+bpms+'</td><td>'+(r.ear||'—')+'</td><td>'+(r.note||'')+'</td></tr>';
  }).join('');
}

function saveSession(){
  const note=($('eNote')&&$('eNote').value||'').trim();
  const entry={
    date:new Date().toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}),
    bpms:S.map(b=>b.bpm),
    cleans:S.map((_,i)=>blockClean[i]||0),
    ear:typeof window.gtrEar==='function'?window.gtrEar():'—',
    note
  };
  const log=lsGet('gtr-practice-log-v1',[]);
  log.unshift(entry);
  lsSet('gtr-practice-log-v1',JSON.stringify(log.slice(0,40)));
  if($('eNote'))$('eNote').value='';
  renderLog();
}

let clearArmed=false,clearTimer=null;
function clearHistory(){
  const btn=$('eClear');
  if(!clearArmed){
    clearArmed=true;
    if(btn)btn.textContent='Tap again to confirm';
    clearTimer=setTimeout(()=>{
      clearArmed=false;
      if(btn)btn.textContent='Clear history';
    },3000);
    return;
  }
  clearArmed=false;
  if(clearTimer)clearTimeout(clearTimer);
  if(btn)btn.textContent='Clear history';
  lsSet('gtr-practice-log-v1','[]');
  renderLog();
}

function initSession(){
  blockClean=S.map(()=>0);
  applyLastTempos();
  remain=S[0].min*60;
  renderTimer();
  renderMet();
  renderLog();
  requestAnimationFrame(ledLoop);

  $('eStart').addEventListener('click',toggleRun);
  $('eNext').addEventListener('click',()=>nextBlock(false));
  $('eRestart').addEventListener('click',restartBlock);
  $('eMet').addEventListener('click',()=>{ensureAc();toggleMet();$('eMet').textContent=metOn?'Stop click':'Start click'});
  $('eBpmDown').addEventListener('click',()=>bumpBpm(-5));
  $('eBpmUp').addEventListener('click',()=>bumpBpm(5));
  $('eClean').addEventListener('click',cleanRep);
  $('eMistake').addEventListener('click',mistake);
  $('eSave').addEventListener('click',saveSession);
  $('eClear').addEventListener('click',clearHistory);
  $('eBlocks').addEventListener('click',e=>{
    const b=e.target.closest('.switch');
    if(!b)return;
    goBlock(+b.dataset.i);
  });

  document.addEventListener('keydown',e=>{
    const t=e.target;
    if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
    const k=e.key.toLowerCase();
    if(k===' '){e.preventDefault();toggleRun()}
    else if(k==='m'){e.preventDefault();ensureAc();toggleMet();$('eMet').textContent=metOn?'Stop click':'Start click'}
    else if(k==='c'){e.preventDefault();cleanRep()}
    else if(k==='x'){e.preventDefault();mistake()}
  });
}

document.addEventListener('DOMContentLoaded',initSession);
