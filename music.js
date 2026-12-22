// Background music, played through the app's own audio context. All tracks are free to share (CC0 or public domain).
// Each is clips/music-<id>.mp3, trimmed to three minutes or less, matched in loudness and fading out at the end. Changed a file? Update its v.
// easy:1 = calmer, for recovery and relief workouts. The rest play on lifting days.
const TRACKS=[
{id:"roller",n:"Roller Fever",by:"Loyalty Freak Music",v:"d66ca3c0"},
{id:"funk",n:"Make Funk",by:"HoliznaCC0",v:"f1282079"},
{id:"movin",n:"Gotta Keep On Movin'",by:"Bryan Teoh",v:"c5589b05"},
{id:"happy",n:"Happy Dance",by:"HoliznaCC0",v:"957ade53"},
{id:"street",n:"Monarch of the Street",by:"Loyalty Freak Music",v:"7c6ce2fb"},
{id:"loop",n:"Funky Energy",by:"Kevin MacLeod",v:"a0df7453"},
{id:"feet",n:"Can't Stop My Feet",by:"Loyalty Freak Music",v:"da9431ae"},
{id:"groovin",n:"Groovin",by:"Brian Boyko",v:"cfc47265"},
{id:"eighties",n:"Back in the 80s",by:"HoliznaCC0",v:"4670d795"},
{id:"energy",n:"Last Energy for the Day",by:"Loyalty Freak Music",v:"60d55b0b"},
{id:"chillin",n:"Chillin at the Club",by:"Loyalty Freak Music",v:"42b48a01",easy:1},
{id:"jams",n:"Jams",by:"HoliznaCC0",v:"ea301d4d",easy:1},
{id:"jammin",n:"Be Jammin",by:"Alexander Nakarada",v:"07f82b40",easy:1},
{id:"city",n:"City Lights",by:"HoliznaCC0",v:"0eebfa61",easy:1},
{id:"sunny",n:"Sunny Afternoon",by:"HoliznaCC0",v:"aeb604e4",easy:1}
];
const Music=(()=>{
  const LOW=.28,KEY='hml-music'; // LOW = how far the music drops while the coach talks
  let ac,out,cur=null,on=false,easy=false,vol=.5,low=false,skip={},only=null,busy=0,fails=0,after=0,note=()=>{};
  let at={};try{at=JSON.parse(localStorage.getItem(KEY))||{}}catch{} // the last song of each kind, so the next workout carries on from there
  const files={};
  const pool=()=>{if(only)return TRACKS.filter(t=>t.id===only);const a=TRACKS.filter(t=>!!t.easy===easy),b=a.filter(t=>!skip[t.id]);return b.length?b:a};
  const following=id=>{const p=pool(),all=TRACKS.filter(t=>!!t.easy===easy),i=all.findIndex(t=>t.id===id);if(only||i<0)return p[0];
    for(let k=1;k<=all.length;k++){const t=all[(i+k)%all.length];if(p.includes(t))return t}return p[0]};
  const load=t=>files[t.id]??=fetch('clips/music-'+t.id+'.mp3?v='+t.v).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete files[t.id];throw e});
  const decode=b=>{try{return new OfflineAudioContext(2,1,32000).decodeAudioData(b)}catch{return ac.decodeAudioData(b)}};
  const glide=(g,v,s)=>{const t=ac.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(v,t,s)};
  const level=()=>{if(out)glide(out.gain,vol*(low?LOW:1),low?.08:.45)};
  const where=()=>cur?.src?Math.max(0,cur.from+ac.currentTime-cur.t0):cur?.from||0;
  function drop(fade){const c=cur;if(!c?.src)return;c.from=where();const s=c.src,g=c.gain;c.src=null;s.onended=null;try{glide(g.gain,0,fade/4);s.stop(ac.currentTime+fade)}catch{}}
  function start(){if(!on||!cur?.buf||cur.src||!ac)return;const c=cur;if(c.from>c.buf.duration-1)c.from=0;
    const s=ac.createBufferSource(),g=ac.createGain();s.buffer=c.buf;g.gain.setValueAtTime(0,ac.currentTime);g.gain.linearRampToValueAtTime(1,ac.currentTime+.8);
    s.connect(g).connect(out);s.onended=()=>{if(cur===c&&c.src===s)next()};s.start(0,c.from);c.src=s;c.gain=g;c.t0=ac.currentTime}
  async function pick(t){const me=++busy;after=0;drop(1);cur={t,from:0};note(t);
    try{const b=await load(t);if(me!==busy)return;const buf=await decode(b.slice(0));if(me!==busy)return;delete files[t.id];fails=0;cur.buf=buf;start();
      if(!only){at[easy?'easy':'lift']=t.id;try{localStorage.setItem(KEY,JSON.stringify(at))}catch{}load(following(t.id)).catch(()=>{})}
    }catch{if(me!==busy)return;cur=null;after=Date.now()+(++fails<3?500:15000);after&&(at.miss=t.id)}} // no signal: try the next one, then wait
  function next(){if(on)pick(following(cur?.t.id??at.miss??at[easy?'easy':'lift']))}
  // Tracks fade out over their last four seconds, so the next one comes in just before the end.
  setInterval(()=>{if(!on||!ac)return;if(after&&Date.now()>after)next();else if(cur?.src&&cur.buf.duration-where()<2.5)next()},500);
  return{
    // A new context means everything has to be rebuilt on it.
    use(c){if(cur?.src){try{cur.from=where()}catch{}cur.src.onended=null;cur.src=null}ac=c;out=ac.createGain();out.gain.value=vol*(low?LOW:1);out.connect(ac.destination);start()},
    set(o){vol=o.vol;skip=o.skip||{};level()},
    ready(e){easy=!!e;only=null;load(following(at[easy?'easy':'lift'])).catch(()=>{})}, // fetch the first song early
    play(e){if(!ac)return;const same=cur&&!only&&easy===!!e;on=true;easy=!!e;only=null;if(same&&cur.buf)start();else if(!same)next()},
    preview(id){if(!ac)return;on=true;only=id;pick(TRACKS.find(t=>t.id===id))},
    pause(){on=false;drop(.6)},
    stop(fade=1.5){on=false;busy++;after=0;drop(fade);cur=null;only=null;note(null)},
    next,duck(v){if(low!==v){low=v;level()}},
    get now(){return cur?.t},get on(){return on},get only(){return only},
    get state(){return{on,id:cur?.t.id,playing:!!cur?.src,pos:cur?where():0,gain:out?.gain.value}},
    onchange(f){note=f}};
})();
