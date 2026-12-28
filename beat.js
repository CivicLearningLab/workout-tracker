// Drums and bass for the dance sessions, made on the device so every move change lands exactly on the beat.
// Beats are placed on the audio clock a little ahead of time. el = seconds into the current step, T = seconds per beat.
const Beat=(()=>{
  const AHEAD=1.2,ROOTS=[55,43.65,65.41,49],CHORDS=[[220,261.6,329.6],[174.6,220,261.6],[196,261.6,329.6],[196,246.9,293.7]]; // A minor, F, C, G: one per eight counts
  let ac=null,bus=null,noise=null,key='',anchor=0,n=0,level=0;
  function quiet(){if(bus){const b=bus;bus=null;try{b.gain.cancelScheduledValues(ac.currentTime);b.gain.setTargetAtTime(0,ac.currentTime,.02);setTimeout(()=>b.disconnect(),200)}catch{}}key=''}
  function open(c){if(ac!==c){ac=c;noise=c.createBuffer(1,c.sampleRate/2,c.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    bus=c.createGain();bus.gain.value=level;bus.connect(c.destination)}
  const env=(t,v,len)=>{const g=ac.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+len);g.connect(bus);return g};
  function tone(t,f,v,len,type='triangle',to){const o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+.09);o.connect(env(t,v,len));o.start(t);o.stop(t+len)}
  function hiss(t,kind,f,v,len){const s=ac.createBufferSource(),q=ac.createBiquadFilter();s.buffer=noise;q.type=kind;q.frequency.value=f;s.connect(q).connect(env(t,v,len));s.start(t,Math.random()*.2,len)}
  // One beat. soft = the quiet version between sets. lead = the count-in. fill = the last two beats before a change.
  function hit(t,i,T,{soft,lead,fill}){const bar=Math.floor(i/8)%4,b=i%8;
    if(lead){tone(t,b%4?784:1047,.5,.09);hiss(t+T/2,'highpass',8000,.12,.04);if(b>5)hiss(t,'bandpass',1900,.4,.12);return}
    hiss(t+T/2,'highpass',7500,soft?.14:.28,.05);
    if(soft){if(b%4===0)CHORDS[bar].forEach(f=>tone(t,f,.1,T*3.5));return}
    tone(t,150,1,.24,'sine',46);if(b%2)hiss(t,'bandpass',1700,.6,.16);
    if(b===0&&i>8)hiss(t,'highpass',5000,.3,.5);
    tone(t,ROOTS[bar],.5,T*.45);tone(t+T/2,ROOTS[bar]*(b%4===3?1.5:2),.38,T*.4);
    CHORDS[bar].forEach(f=>tone(t+T/2,f*2,.07,T*.35));
    if(fill&&b>5)for(const x of[.25,.5,.75])hiss(t+T*x,'bandpass',1700+x*600,.35,.07)}
  // Call often. at(i) says what beat i is, or null for silence. on(i,t) lets the coach's calls be placed on the same clock.
  function run(c,k,el,T,vol,at,on){
    if(!c||c.state!=='running')return;const now=c.currentTime,want=now-el;
    if(key!==k||ac!==c||!bus||Math.abs(want-anchor)>.09){quiet();level=vol;open(c);key=k;anchor=want;n=Math.ceil((el+.02)/T)}
    if(level!==vol){level=vol;bus.gain.setTargetAtTime(vol,now,.06)}
    for(;anchor+n*T<now+AHEAD;n++){const w=at(n),t=anchor+n*T;if(!w)break;if(t<now)continue;hit(t,n,T,w);on?.(n,t)}}
  // A recorded word, placed on the beat.
  const word=(b,[from,len],t)=>{const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.connect(g).connect(ac.destination);s.start(t,Math.max(0,from),len+.05);return s};
  return{run,quiet,word,get state(){return{key,n,anchor,level}}}})();
