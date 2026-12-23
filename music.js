// Background music, played through the app's own audio context. All tracks are free to share (CC0 or public domain).
// Each is clips/music-<id>.mp3, trimmed to three minutes or less, matched in loudness and fading out at the end. Changed a file? Update its v.
// easy:1 = calmer, for recovery and relief workouts. The rest play on lifting days, and g is their style.
// A song is downloaded only when it is about to play, then kept on the device. The first time through goes in this order, later ones are shuffled.
const TRACKS=[
{id:"funkeriffic",n:"Funkeriffic",by:"Kevin MacLeod",v:"15448bcc",g:"funk"},
{id:"onfire",n:"I'm on Fire",by:"Loyalty Freak Music",v:"c418c028",g:"dance"},
{id:"popcity",n:"Pop City",by:"Komiku",v:"6f8e299d",g:"game"},
{id:"falling",n:"Falling in Love with Yourself",by:"HoliznaCC0",v:"7d9f089d",g:"guitar"},
{id:"gameshow",n:"Gameshow Brazz",by:"John Bartmann",v:"d25fdf43",g:"dance"},
{id:"limit70",n:"Limit 70",by:"Kevin MacLeod",v:"3638f447",g:"game"},
{id:"ride",n:"Take the Ride",by:"Bryan Teoh",v:"acf9cf11",g:"funk"},
{id:"roof",n:"Rumbling Roof",by:"Soft and Furious",v:"83eba8f0",g:"dance"},
{id:"partner",n:"Grab a Partner",by:"Loyalty Freak Music",v:"f57e82a9",g:"game"},
{id:"groovy",n:"Everything Is Groovy",by:"Komiku",v:"c6e2c7ee",g:"dance"},
{id:"classic",n:"Classic",by:"HoliznaCC0",v:"17dd62c7",g:"guitar"},
{id:"coming",n:"Coming to the City",by:"Komiku",v:"77811c88",g:"game"},
{id:"westend",n:"3 am West End",by:"statusq",v:"a558dffe",g:"funk"},
{id:"shenzhen",n:"Shenzhen Nightlife",by:"Kevin MacLeod",v:"eee90dac",g:"dance"},
{id:"level3",n:"Level 3",by:"HoliznaCC0",v:"be195d77",g:"game"},
{id:"shake",n:"Shake Me, Baby",by:"Soft and Furious",v:"62bdef4d",g:"dance"},
{id:"jump",n:"Jump and Shoot Stuff 101",by:"Komiku",v:"b3342fbe",g:"game"},
{id:"rush",n:"Rush",by:"FreePD",v:"1ee8fdbe",g:"funk"},
{id:"robot",n:"Dance Robot Activate",by:"Loyalty Freak Music",v:"32f4a8e6",g:"dance"},
{id:"busted",n:"Busted Jazz",by:"HoliznaCC0",v:"d42f48ae",g:"guitar"},
{id:"expressway",n:"Run on the Expressway",by:"Komiku",v:"eff4e9aa",g:"game"},
{id:"arpent",n:"Arpent",by:"Kevin MacLeod",v:"c8c632e0",g:"dance"},
{id:"travel",n:"Traveling in Your Mind",by:"Loyalty Freak Music",v:"20540f90",g:"funk"},
{id:"finallevel",n:"Final Level",by:"HoliznaCC0",v:"a76cb044",g:"game"},
{id:"crazy",n:"Dance Like Crazy",by:"Soft and Furious",v:"5d86167a",g:"dance"},
{id:"strike",n:"Second Strike",by:"Komiku",v:"750bd857",g:"game"},
{id:"sweat",n:"Sweat Time",by:"Loyalty Freak Music",v:"f75176bc",g:"dance"},
{id:"selfcare",n:"Self Care",by:"HoliznaCC0",v:"5273ad29",g:"guitar"},
{id:"streetlove",n:"Street of Love",by:"Loyalty Freak Music",v:"0f5445ad",g:"funk"},
{id:"synths",n:"Retro Synths",by:"HoliznaCC0",v:"5c91f8f8",g:"dance"},
{id:"walk",n:"Time for the Walk of the Day",by:"Komiku",v:"9baa8e80",g:"game"},
{id:"break",n:"Take a Break",by:"Loyalty Freak Music",v:"d1a4af05",g:"dance"},
{id:"hardmode",n:"Hard Mode",by:"HoliznaCC0",v:"dd24cff7",g:"game"},
{id:"hightech",n:"High Technologic Beat Explosion",by:"Loyalty Freak Music",v:"a61e3f1a",g:"dance"},
{id:"money",n:"Make Money",by:"HoliznaCC0",v:"30db6163",g:"funk"},
{id:"road3",n:"Road 3 Chill",by:"Komiku",v:"229c6d78",g:"game"},
{id:"treat",n:"Vicious Treat",by:"Soft and Furious",v:"1937b551",g:"guitar"},
{id:"daydreams",n:"Day Dreams",by:"HoliznaCC0",v:"3c1bf349",g:"dance"},
{id:"legends",n:"Legends",by:"HoliznaCC0",v:"0b8769da",g:"game"},
{id:"nightlife",n:"Night Life",by:"HoliznaCC0",v:"b8a0be62",g:"funk"},
{id:"tilldie",n:"Dance Till You Die",by:"HoliznaCC0",v:"4cdd3e1e",g:"dance"},
{id:"coins",n:"Coins",by:"HoliznaCC0",v:"4a0d243a",g:"game"},
{id:"lostcity",n:"Lost in the City",by:"HoliznaCC0",v:"826322c7",g:"dance"},
{id:"roller",n:"Roller Fever",by:"Loyalty Freak Music",v:"d66ca3c0",g:"dance"},
{id:"funk",n:"Make Funk",by:"HoliznaCC0",v:"f1282079",g:"funk"},
{id:"energy",n:"Last Energy for the Day",by:"Loyalty Freak Music",v:"60d55b0b",g:"guitar"},
{id:"movin",n:"Gotta Keep On Movin'",by:"Bryan Teoh",v:"c5589b05",g:"funk"},
{id:"happy",n:"Happy Dance",by:"HoliznaCC0",v:"957ade53",g:"dance"},
{id:"loop",n:"Funky Energy",by:"Kevin MacLeod",v:"a0df7453",g:"funk"},
{id:"feet",n:"Can't Stop My Feet",by:"Loyalty Freak Music",v:"da9431ae",g:"dance"},
{id:"groovin",n:"Groovin",by:"Brian Boyko",v:"cfc47265",g:"funk"},
{id:"eighties",n:"Back in the 80s",by:"HoliznaCC0",v:"4670d795",g:"dance"},
{id:"street",n:"Monarch of the Street",by:"Loyalty Freak Music",v:"7c6ce2fb",g:"funk"},
{id:"catcity",n:"Cat City",by:"Komiku",v:"86f7bbee",easy:1},
{id:"poor",n:"Poor, but Happy",by:"HoliznaCC0",v:"e149c987",easy:1},
{id:"picnic",n:"Go to the Picnic",by:"Loyalty Freak Music",v:"d2c0f747",easy:1},
{id:"martini",n:"Martini Sunset",by:"FreePD",v:"9a5c4ca3",easy:1},
{id:"bechillin",n:"Be Chillin",by:"Alexander Nakarada",v:"0dcd6b45",easy:1},
{id:"sunshine",n:"City Sunshine",by:"Kevin MacLeod",v:"2725abf1",easy:1},
{id:"friends",n:"Friends' Theme",by:"Komiku",v:"5efa66cc",easy:1},
{id:"relax",n:"Relax a While",by:"HoliznaCC0",v:"73b520b2",easy:1},
{id:"summer",n:"Summer Pride",by:"Loyalty Freak Music",v:"9dadaced",easy:1},
{id:"hippety",n:"Hippety Hop",by:"Alexander Nakarada",v:"2dc4b74a",easy:1},
{id:"dub",n:"Sunday Dub",by:"Kevin MacLeod",v:"faa41c05",easy:1},
{id:"gambling",n:"A Good Bass for Gambling",by:"Komiku",v:"fab83f7f",easy:1},
{id:"cool",n:"Keeping Cool",by:"HoliznaCC0",v:"c845c86c",easy:1},
{id:"shoes",n:"Walking Shoes",by:"Loyalty Freak Music",v:"a01d4ec8",easy:1},
{id:"daytrips",n:"Day Trips",by:"HoliznaCC0",v:"307662ee",easy:1},
{id:"softly",n:"Softly",by:"Loyalty Freak Music",v:"8d5679d7",easy:1},
{id:"goodtimes",n:"The Good Times",by:"HoliznaCC0",v:"b7b6580b",easy:1},
{id:"chillwave",n:"Winter's Chillwave",by:"Loyalty Freak Music",v:"774bacfe",easy:1},
{id:"windows",n:"Windows Down",by:"HoliznaCC0",v:"2052c420",easy:1},
{id:"chills",n:"Chills",by:"HoliznaCC0",v:"ab453fc8",easy:1},
{id:"coffee",n:"Morning Coffee",by:"HoliznaCC0",v:"f5be298c",easy:1},
{id:"chillin",n:"Chillin at the Club",by:"Loyalty Freak Music",v:"42b48a01",easy:1},
{id:"jams",n:"Jams",by:"HoliznaCC0",v:"ea301d4d",easy:1},
{id:"jammin",n:"Be Jammin",by:"Alexander Nakarada",v:"07f82b40",easy:1},
{id:"city",n:"City Lights",by:"HoliznaCC0",v:"0eebfa61",easy:1},
{id:"sunny",n:"Sunny Afternoon",by:"HoliznaCC0",v:"aeb604e4",easy:1}
];
const STYLES=[['funk','Funk and groove'],['dance','Dance and house'],['game','Synth and video game'],['guitar','Guitar']];
const Music=(()=>{
  const LOW=.28,KEY='hml-music'; // LOW = how far the music drops while the coach talks
  let ac,out,cur=null,on=false,easy=false,vol=.5,low=false,skip={},only=null,busy=0,fails=0,after=0,note=()=>{};
  let at={};try{at=JSON.parse(localStorage.getItem(KEY))||{}}catch{} // per kind: the last song, and the ones still to come (liftQ, easyQ), so nothing repeats until all have played
  const kind=()=>easy?'easy':'lift',keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(at))}catch{}};
  const files={};
  const pool=()=>{if(only)return TRACKS.filter(t=>t.id===only);const a=TRACKS.filter(t=>!!t.easy===easy),b=a.filter(t=>!skip[t.id]);return b.length?b:a};
  const following=()=>{const p=pool();if(only)return p[0];const k=kind()+'Q',find=()=>(at[k]||[]).map(id=>p.find(t=>t.id===id)).find(t=>t&&t.id!==cur?.t.id);
    let t=find();if(t)return t;
    const ids=TRACKS.filter(t=>!!t.easy===easy).map(t=>t.id),last=at[kind()];
    if(at[k]){for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}if(ids[0]===last)ids.push(ids.shift())}
    at[k]=ids;keep();return find()||p[0]};
  // Songs already on this device, for when there is no signal.
  const saved=async()=>{try{const u=(await(await caches.open('coach-voice')).keys()).map(r=>r.url);return pool().filter(t=>t.id!==cur?.t.id&&u.some(x=>x.includes('/music-'+t.id+'.mp3?v='+t.v)))}catch{return[]}};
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
      if(!only){at[kind()]=t.id;at[kind()+'Q']=(at[kind()+'Q']||[]).filter(i=>i!==t.id);keep();load(following()).catch(()=>{})}
    }catch{if(me!==busy)return;const s=only?[]:await saved();if(me!==busy)return;fails++;if(s.length&&fails<3)return pick(s[Math.floor(Math.random()*s.length)]);cur=null;after=Date.now()+15000}} // no signal: play a saved song, or wait and try again
  function next(){if(on)pick(following())}
  // Tracks fade out over their last four seconds, so the next one comes in just before the end.
  setInterval(()=>{if(!on||!ac)return;if(after&&Date.now()>after)next();else if(cur?.src&&cur.buf.duration-where()<2.5)next()},500);
  return{
    // A new context means everything has to be rebuilt on it.
    use(c){if(cur?.src){try{cur.from=where()}catch{}cur.src.onended=null;cur.src=null}ac=c;out=ac.createGain();out.gain.value=vol*(low?LOW:1);out.connect(ac.destination);start()},
    set(o){vol=o.vol;skip=o.skip||{};level()},
    ready(e){easy=!!e;only=null;load(following()).catch(()=>{})}, // fetch the first song early
    play(e){if(!ac)return;const same=cur&&!only&&easy===!!e;on=true;easy=!!e;only=null;if(same&&cur.buf)start();else if(!same)next()},
    preview(id){if(!ac)return;on=true;only=id;pick(TRACKS.find(t=>t.id===id))},
    pause(){on=false;drop(.6)},
    stop(fade=1.5){on=false;busy++;after=0;drop(fade);cur=null;only=null;note(null)},
    next,duck(v){if(low!==v){low=v;level()}},
    get now(){return cur?.t},get on(){return on},get only(){return only},
    get state(){return{on,id:cur?.t.id,playing:!!cur?.src,pos:cur?where():0,gain:out?.gain.value}},
    onchange(f){note=f}};
})();
