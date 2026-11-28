/* Shared music theory + Karplus-Strong guitar + metronome core (VERBATIM where marked) */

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

/* Metronome / chime — same AudioContext as EA */
let ac=null,nextT=0,beat=0,queue=[],metInt=null,metOn=false;

function ensureAc(){
  if(!ea())return false;
  ac=EA;
  return true;
}

function tone(t,f,peak,len){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+0.003);g.gain.exponentialRampToValueAtTime(0.0001,t+len);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len+0.02)}
function sched(){while(nextT<ac.currentTime+0.12){const a=beat%4===0;tone(nextT,a?1600:1000,a?0.6:0.35,0.05);queue.push({t:nextT,b:beat%4});nextT+=60/S[cur].bpm;beat++}}
function chime(){if(!ac)return;const t=ac.currentTime+0.02;tone(t,660,0.4,0.5);tone(t+0.18,990,0.35,0.7)}

function startMet(){
  if(!ensureAc())return;
  if(metOn)return;
  metOn=true;
  beat=0;queue=[];
  nextT=ac.currentTime+0.06;
  sched();
  metInt=setInterval(sched,25);
}
function stopMet(){
  metOn=false;
  if(metInt){clearInterval(metInt);metInt=null}
  queue=[];
}
function toggleMet(){if(metOn)stopMet();else startMet()}
