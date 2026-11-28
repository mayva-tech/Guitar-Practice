/* Pitch trainer + fretboard */

const $=id=>document.getElementById(id);
const rnd=a=>a[Math.floor(Math.random()*a.length)];

const ALL=[1,2,3,4,5,6,7,8];
const LV=[
 {n:'1 and 5',deg:[1,5],len:1},
 {n:'1, 3, 5',deg:[1,3,5],len:1},
 {n:'Steps 1–5',deg:[1,2,3,4,5],len:1},
 {n:'Whole scale',deg:ALL,len:1},
 {n:'3-note phrases',deg:[1,2,3,4,5],len:3,s1:true},
 {n:'4-note phrases',deg:ALL,len:4},
 {n:'5 notes, new key each time',deg:ALL,len:5,rk:true}];

let st={
  key:1, // G major default
  rand:false,
  cue:true,
  mode:'tap',
  lab:'deg',
  lv:0,
  best:0,
  q:null,
  ans:[],
  hits:[],
  streak:0,
  missRow:0,
  right:0,
  total:0,
  revealed:false
};

function loadPitch(){
  try{
    const raw=localStorage.getItem('gtr-pitch-v1');
    if(!raw)return;
    const o=JSON.parse(raw);
    if(typeof o.lv==='number')st.lv=Math.max(0,Math.min(LV.length-1,o.lv));
    if(typeof o.best==='number')st.best=Math.max(0,Math.min(LV.length-1,o.best));
    if(typeof o.key==='number'&&o.key>=0&&o.key<KEYS.length)st.key=o.key;
    if(typeof o.rand==='boolean')st.rand=o.rand;
    if(o.mode==='tap'||o.mode==='guitar')st.mode=o.mode;
    if(o.lab==='deg'||o.lab==='name'||o.lab==='none')st.lab=o.lab;
  }catch(e){}
}
function savePitch(){
  try{
    localStorage.setItem('gtr-pitch-v1',JSON.stringify({
      lv:st.lv,best:st.best,key:st.key,rand:st.rand,mode:st.mode,lab:st.lab
    }));
  }catch(e){}
}

function tonicPos(){const R=T();return R-50<=9?{s:3,f:R-50}:{s:2,f:R-55}}
function posOf(m){const tp=tonicPos(),lo=Math.max(0,tp.f-1),hi=tp.f+3,order=[];for(let i=tp.s;i>=0;i--)order.push(i);for(let i=tp.s+1;i<6;i++)order.push(i);
 for(const i of order){const f=m-STR[i][1];if(f>=lo&&f<=hi)return{s:i,f}}
 let b=null;STR.forEach((s,i)=>{const f=m-s[1];if(f>=0&&f<=FR&&(!b||Math.abs(f-tp.f)<Math.abs(b.f-tp.f)))b={s:i,f}});return b}
function tab(ms){const L=STR.map(s=>s[0]+'|-');ms.forEach(m=>{const p=posOf(m);STR.forEach((s,i)=>{L[i]+=(p&&p.s===i?String(p.f).padStart(2,'-'):'--')+'-'})});return L.join('\n')}

function flash(m){document.querySelectorAll('#eFb2 .fc[data-m="'+m+'"] .dt').forEach(d=>{d.classList.remove('flash');void d.offsetWidth;d.classList.add('flash')})}
function renderFb(){const hit={};st.hits.forEach((m,i)=>{const p=posOf(m);if(p){const k=p.s+','+p.f;(hit[k]=hit[k]||[]).push(i+1)}});
 let h='';STR.forEach((s,i)=>{h+='<div class="sn">'+s[0]+'</div>';for(let f=0;f<=FR;f++){const m=s[1]+f,d=degOf(m),k=i+','+f,hh=hit[k];
  const lab=hh?hh.join(','):st.lab==='deg'?(d>0?d:''):st.lab==='name'?(d>0?nameOf(m):''):'';
  const degCls=d>0?' deg'+d:'';
  const dot=hh||(d>0&&st.lab!=='none')?'<span class="dt'+degCls+(hh?' hit':d===1?' r':'')+'">'+lab+'</span>':'';
  h+='<button class="fc'+(f===0?' f0':'')+'" style="--sw:'+s[2]+'px" data-m="'+m+'" aria-label="'+s[0]+' string fret '+f+', '+nameOf(m)+(d>0?', step '+d:'')+'">'+dot+'</button>'}});
 h+='<div></div>';for(let f=0;f<=FR;f++)h+='<div class="fn'+([3,5,7,9,12,15].includes(f)?' in':'')+'">'+f+'</div>';$('eFb2').innerHTML=h}

function genQ(){const L=LV[st.lv];let ds=[];
 if(L.len===1){let d;do{d=rnd(L.deg)}while(st.q&&st.q.d.length===1&&d===st.q.d[0]&&L.deg.length>1);ds=[d]}
 else{let p=L.s1?1:rnd([1,3,5].filter(x=>L.deg.includes(x)));ds=[p];while(ds.length<L.len){const c=L.deg.filter(d=>d!==p&&Math.abs(d-p)<=3);p=rnd(c.length?c:L.deg);ds.push(p)}}
 return{d:ds,m:ds.map(d=>T()+semi(d))}}

function fmtAns(ds,ms){
  return ds.map((d,i)=>{
    const n=norm(d);
    return n+' ('+SOL[n-1]+', '+nameOf(ms[i])+')';
  }).join(' → ');
}

function setFb(msg,ok){
  const el=$('eFb');
  if(!el)return;
  el.textContent=msg||'';
  el.className='fbk'+(ok===true?' ok':ok===false?' bad':'');
}

function renderSlots(){
  const L=st.q?st.q.d.length:1;
  let h='';
  for(let i=0;i<L;i++){
    const a=st.ans[i];
    let cls='slot';
    if(a!=null){
      if(st.revealed){
        const want=norm(st.q.d[i]);
        cls+=' '+(norm(a)===want?'ok':'bad');
      }else cls+=' filled';
    }
    h+='<div class="'+cls+'">'+(a!=null?a:'')+'</div>';
  }
  $('eSlots').innerHTML=h;
  $('eUndo').hidden=!(st.mode==='tap'&&st.q&&st.q.d.length>1&&st.ans.length&&!st.revealed);
}

function renderSteps(){
  const names=K()[2].split(' ');
  let h='';
  for(let d=1;d<=8;d++){
    const n=norm(d);
    const note=d===8?names[0]+'↑':names[n-1];
    h+='<button type="button" class="step deg'+d+'" data-d="'+d+'"><span class="snb">'+d+'</span><span class="ssd">'+SOL[d===8?7:n-1]+' · '+note+'</span></button>';
  }
  $('eSteps').innerHTML=h;
}

function renderLevels(){
  let h='';
  LV.forEach((L,i)=>{
    const locked=i>st.best;
    h+='<button type="button" class="lv'+(i===st.lv?' on':'')+(locked?' mut':'')+'" data-lv="'+i+'"'+(locked?' disabled':'')+'>'+(i+1)+'. '+L.n+'</button>';
  });
  $('eLevels').innerHTML=h;
}

function renderStatus(){
  const L=LV[st.lv];
  $('eStatus').textContent='Level '+(st.lv+1)+' of 7 · '+L.n+' · key of '+K()[0]+' major';
  const pct=st.total?Math.round(100*st.right/st.total):0;
  $('eStats').textContent='Streak '+st.streak+'/5 · '+st.right+' of '+st.total+' right ('+pct+'%) this session';
}

function renderPrompt(){
  if(!st.q){
    $('ePrompt').textContent='Press New question';
    $('eTab').textContent='';
    return;
  }
  const L=st.q.d.length;
  if(st.mode==='guitar'&&st.revealed){
    $('ePrompt').textContent='It was: '+fmtAns(st.q.d,st.q.m);
  }else if(st.mode==='guitar'){
    $('ePrompt').textContent=L===1?'Play the note on your guitar, then Reveal.':('Play the '+L+'-note phrase, then Reveal.');
  }else{
    $('ePrompt').textContent=L===1?'Name the step.':'Name each step in order.';
  }
  if(st.revealed||(st.mode==='guitar'&&st.hits.length)){
    $('eTab').textContent=tab(st.q.m);
  }else{
    $('eTab').textContent='';
  }
}

function renderMode(){
  const tap=st.mode==='tap';
  $('eModeTap').classList.toggle('on',tap);
  $('eModeGuitar').classList.toggle('on',!tap);
  $('eStepsWrap').hidden=!tap;
  $('eGuitarActs').hidden=tap;
  $('eReveal').hidden=!( !tap && st.q && !st.revealed);
  $('eGot').hidden=!( !tap && st.revealed);
  $('eMiss').hidden=!( !tap && st.revealed);
}

function renderAll(){
  renderLevels();
  renderStatus();
  renderSteps();
  renderSlots();
  renderPrompt();
  renderMode();
  renderFb();
  $('eKey').value=String(st.key);
  $('eRand').checked=st.rand;
  $('eCue').checked=st.cue;
  $('eLab').value=st.lab;
}

function playKeyThenMelody(forceCue){
  if(!ea())return;
  hush();
  const t0=now();
  const needCue=forceCue||st.cue;
  let t=t0;
  if(needCue)t=cadence(t0);
  melody(st.q.m,t);
}

function newQ(){
  if(!ea())return;
  const prevKey=st.key;
  if(st.rand||LV[st.lv].rk){
    st.key=Math.floor(Math.random()*KEYS.length);
  }
  const keyChanged=st.key!==prevKey;
  st.q=genQ();
  st.ans=[];
  st.hits=[];
  st.revealed=false;
  setFb('');
  const forceCue=keyChanged||st.missRow>=2;
  playKeyThenMelody(forceCue||st.cue);
  if(st.missRow>=2){
    setFb("Two misses in a row: you'll hear the key again first. Sing the home note before you answer.");
  }
  st.missRow=0;
  savePitch();
  renderAll();
}

function replay(){
  if(!st.q||!ea())return;
  hush();
  melody(st.q.m,now());
}

function hearKey(){
  if(!ea())return;
  hush();
  const t=cadence(now());
  pl(T(),t,0.42);
}

function grade(){
  if(!st.q||st.revealed)return;
  st.revealed=true;
  const ok=st.ans.every((a,i)=>norm(a)===norm(st.q.d[i]));
  st.total++;
  st.hits=st.q.m.slice();
  if(ok){
    st.right++;
    st.streak++;
    st.missRow=0;
    let msg='Right: '+fmtAns(st.q.d,st.q.m)+'.';
    if(st.streak>=5){
      st.streak=0;
      if(st.lv<LV.length-1){
        st.lv++;
        st.best=Math.max(st.best,st.lv);
        msg+=' Five in a row. Up to level '+(st.lv+1)+': '+LV[st.lv].n+'.';
      }else{
        msg+=' Five in a row. Try turning off the key cue for a harder session.';
      }
    }
    setFb(msg,true);
  }else{
    st.streak=0;
    st.missRow++;
    let msg='It was '+fmtAns(st.q.d,st.q.m)+'. Listen again.';
    if(st.missRow>=2)msg+=" Two misses in a row: you'll hear the key again first. Sing the home note before you answer.";
    setFb(msg,false);
    if(ea()){
      hush();
      setTimeout(()=>{if(st.q)melody(st.q.m,now())},300);
    }
  }
  savePitch();
  renderAll();
}

function answer(d){
  if(st.mode!=='tap'||!st.q||st.revealed)return;
  if(d<1||d>8)return;
  if(ea()){pl(T()+semi(d),now(),0.42);flash(T()+semi(d))}
  st.ans.push(d);
  renderSlots();
  if(st.ans.length>=st.q.d.length)grade();
}

function undo(){
  if(st.revealed||!st.ans.length)return;
  st.ans.pop();
  renderSlots();
}

function reveal(){
  if(st.mode!=='guitar'||!st.q||st.revealed)return;
  st.revealed=true;
  st.hits=st.q.m.slice();
  setFb('Reveal: '+fmtAns(st.q.d,st.q.m)+'.');
  if(ea()){hush();melody(st.q.m,now())}
  renderAll();
}

function gotIt(ok){
  if(st.mode!=='guitar'||!st.revealed)return;
  st.total++;
  if(ok){
    st.right++;
    st.streak++;
    st.missRow=0;
    let msg='Marked right.';
    if(st.streak>=5){
      st.streak=0;
      if(st.lv<LV.length-1){
        st.lv++;
        st.best=Math.max(st.best,st.lv);
        msg+=' Five in a row. Up to level '+(st.lv+1)+': '+LV[st.lv].n+'.';
      }else{
        msg+=' Five in a row. Try turning off the key cue for a harder session.';
      }
    }
    setFb(msg,true);
  }else{
    st.streak=0;
    st.missRow++;
    setFb('Marked miss. Two misses in a row forces the key cue next time.',false);
  }
  st.revealed=false;
  st.q=null;
  st.ans=[];
  st.hits=[];
  savePitch();
  renderAll();
}

function onFbClick(e){
  const btn=e.target.closest('.fc');
  if(!btn)return;
  const m=+btn.dataset.m;
  if(!ea())return;
  pl(m,now(),0.42);
  flash(m);
  if(st.mode==='tap'&&st.q&&!st.revealed){
    const d=degOf(m);
    if(d<0){
      st.ans.push('✗');
      renderSlots();
      if(st.ans.length>=st.q.d.length){
        st.revealed=true;
        st.total++;
        st.streak=0;
        st.missRow++;
        st.hits=st.q.m.slice();
        let msg='It was '+fmtAns(st.q.d,st.q.m)+'. Listen again.';
        if(st.missRow>=2)msg+=" Two misses in a row: you'll hear the key again first. Sing the home note before you answer.";
        setFb(msg,false);
        hush();
        setTimeout(()=>{if(st.q)melody(st.q.m,now())},300);
        savePitch();
        renderAll();
      }
      return;
    }
    answer(d);
  }
}

window.gtrEar=()=>{
  const pct=st.total?Math.round(100*st.right/st.total):0;
  return 'L'+(st.lv+1)+' · '+pct+'%';
};

function initTrainer(){
  loadPitch();
  st.best=Math.max(st.best,st.lv);
  renderAll();

  $('eNew').addEventListener('click',newQ);
  $('eReplay').addEventListener('click',replay);
  $('eKeyBtn').addEventListener('click',hearKey);
  $('eUndo').addEventListener('click',undo);
  $('eReveal').addEventListener('click',reveal);
  $('eGot').addEventListener('click',()=>gotIt(true));
  $('eMiss').addEventListener('click',()=>gotIt(false));
  $('eModeTap').addEventListener('click',()=>{st.mode='tap';st.revealed=false;st.ans=[];st.hits=[];savePitch();renderAll()});
  $('eModeGuitar').addEventListener('click',()=>{st.mode='guitar';st.revealed=false;st.ans=[];st.hits=[];savePitch();renderAll()});
  $('eKey').addEventListener('change',e=>{st.key=+e.target.value;st.rand=false;$('eRand').checked=false;savePitch();renderAll()});
  $('eRand').addEventListener('change',e=>{st.rand=e.target.checked;savePitch()});
  $('eCue').addEventListener('change',e=>{st.cue=e.target.checked});
  $('eLab').addEventListener('change',e=>{st.lab=e.target.value;savePitch();renderFb()});
  $('eLevels').addEventListener('click',e=>{
    const b=e.target.closest('[data-lv]');
    if(!b||b.disabled)return;
    st.lv=+b.dataset.lv;
    st.best=Math.max(st.best,st.lv);
    st.q=null;st.ans=[];st.hits=[];st.revealed=false;st.streak=0;
    savePitch();renderAll();
  });
  $('eSteps').addEventListener('click',e=>{
    const b=e.target.closest('[data-d]');
    if(!b)return;
    answer(+b.dataset.d);
  });
  $('eFb2').addEventListener('click',onFbClick);

  document.addEventListener('keydown',e=>{
    const t=e.target;
    if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
    const k=e.key.toLowerCase();
    if(k==='n'){e.preventDefault();newQ()}
    else if(k==='r'){e.preventDefault();replay()}
    else if(k==='k'){e.preventDefault();hearKey()}
    else if(k>='1'&&k<='8'){e.preventDefault();answer(+k)}
  });
}

document.addEventListener('DOMContentLoaded',initTrainer);
document.addEventListener('pointerdown',()=>{ea()}, {once:true});
document.addEventListener('keydown',()=>{ea()}, {once:true});
