{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clone=o=>JSON.parse(JSON.stringify(o)),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const num=(v,lo,hi)=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?Math.min(hi,Math.max(lo,n)):null};

/* ---------- saving: this device first, then the account. Newest edit wins. ---------- */
// HOSTED is set only by build-hosted.sh. The private Claude page leaves it undefined.
const HOSTED=!!window.HOSTED;
const KEY='hml-v1',KINDS=['workouts','exercises','sessions','runs','prefs'];
let S={workouts:{},exercises:{},sessions:{},runs:{},prefs:{}},run=null,base=null,sync='local';
try{const o=JSON.parse(localStorage.getItem(KEY));if(o)KINDS.forEach(k=>S[k]=o[k]||{})}catch{}
try{run=JSON.parse(localStorage.getItem(KEY+'-run'))}catch{}
const saveLocal=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{sync='full'}};
const saveRun=()=>{try{run?localStorage.setItem(KEY+'-run',JSON.stringify(run)):localStorage.removeItem(KEY+'-run')}catch{}};
const busy={},timers={};
async function push(k,id){
  const p=k+'/'+id;if(!base||!ready[k])return;
  if(busy[p]){busy[p]=2;return}
  busy[p]=1;
  try{await coll(k).doc(id).set(clone(S[k][id]));sync='account'}
  catch(e){sync='failed'}
  const again=busy[p]===2;busy[p]=0;if(again)push(k,id);showSync();
}
function put(k,item){item.u=Math.max(Date.now(),(S[k][item.id]?.u||0)+1);S[k][item.id]=item;saveLocal();clearTimeout(timers[k+item.id]);timers[k+item.id]=setTimeout(()=>push(k,item.id),700)}
const ready={};
let DB;const coll=k=>DB.collection(base+'/lists/'+k);
(async()=>{try{
  const [db,user]=await Promise.all([window.claude?.use('db'),window.claude?.use('user')]);
  const id=await user?.id();if(!db||!id)return;
  DB=db;base='data/users/'+id;
  for(const k of KINDS)coll(k).limit(1000).onSnapshot(q=>{
    let hit=false;const there={};
    for(const d of q.docs){const v=d.data();there[d.id]=v.u||0;if((v.u||0)>(S[k][d.id]?.u||0)){S[k][d.id]=clone(v);hit=true}}
    if(!q.metadata.fromCache&&!ready[k]){ready[k]=1;sync='account';for(const i in S[k])if((S[k][i].u||0)>(there[i]??-1))push(k,i)}
    if(hit){saveLocal();quietDraw()}showSync();
  },()=>{ready[k]=0;sync='failed';showSync()});
}catch{sync='failed'}})();
const syncText=()=>HOSTED&&sync!=='full'?'Saved only in this app on this device. Save a backup now and then, because deleting the app or clearing Safari data erases your log.':({full:'This device would not save your latest changes. Check that private browsing is off and storage is free.',local:'Saved on this device. Account saving is not connected yet.',account:'Saved to your Claude account, so it follows you to other devices.',failed:'Saved on this device. Your account could not be reached.'})[sync];
const showSync=()=>{const e=$('sy');if(e)e.textContent=syncText()};
const quietDraw=()=>{if(view!=='edit'&&!live()&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName))draw()};

/* ---------- data helpers ---------- */
const P=()=>({coach:'full',warm:'on',voice:'coach',vol:.8,music:'app',mvol:.5,skip:{},dist:'mi',unit:'lb',bar:null,...S.prefs.main});
const setP=o=>put('prefs',{...S.prefs.main,id:'main',...o});
const inc=()=>P().unit==='kg'?2.5:5;
const workouts=()=>{const m={};STARTERS.forEach(w=>m[w.id]=w);Object.assign(m,S.workouts);return Object.values(m).filter(w=>!w.del)};
const wk=id=>workouts().find(w=>w.id===id);
const ex=x=>{const l=LIB[x];if(l)return l;const c=S.exercises[x];return{n:c?.name||'Your exercise',intro:c?.cue||'',cues:c?.cue?[c.cue]:[],own:1}};
const sessions=()=>Object.values(S.sessions).filter(s=>!s.del).sort((a,b)=>b.at-a.at);
const last=x=>{for(const s of sessions()){const l=s.log.filter(e=>e.x===x&&e.w!=null);if(l.length)return{w:l[l.length-1].w,hit:l.every(e=>e.reps>=e.t),at:s.at,unit:s.unit}}};
const many=(n,w)=>n+' '+w+(n===1?'':'s');
const day=t=>new Date(t).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
function steps(w){const o=[];w.groups.forEach((g,gi)=>g.rounds.forEach((r,ri)=>g.ex.forEach((x,xi)=>{
  if(!o.length)o.push({k:'ready',d:w.ready||20,g:0});
  o.push({k:'work',d:r.w,g:gi,r:ri,x,reps:ex(x).time?1:g.reps?.[x]?.[ri]??r.reps});
  const endG=ri===g.rounds.length-1&&xi===g.ex.length-1;
  if(endG){if(gi<w.groups.length-1)o.push({k:'reset',d:g.gap||Math.max(5,w.reset),g:gi+1})}
  else if(r.r>0)o.push({k:'rest',d:r.r,g:gi});
})));return o}
// Puts a warm-up in front of any lifting workout, unless it has its own. The saved workout stays as it is.
const turn=n=>n+Math.floor(n/3); // so the warm-ups and the three strength days don't line up the same way each time
const withWarm=w=>P().warm==='off'||w.plan||w.easy||w.care||w.burn||w.dance||/warm/i.test(w.groups[0].n+(w.note||''))?w:{...w,groups:[WARM.lift(w,turn(sessions().filter(s=>!s.plan).length)),...w.groups]};
const mins=w=>Math.round(steps(w).reduce((a,s)=>a+s.d,0)/60),setsOf=w=>steps(w).filter(s=>s.k==='work').length;
// Injury-relief moves never ask for a weight.
const bare=x=>LIB[x]?.s===4||!!LIB[x]?.bw,noLoad=w=>w.groups.every(g=>g.ex.every(bare));
const side=x=>ex(x).side?' each side':'';

// Dance sessions build on each other. This names the one to do twice first, until that is done.
const first2=w=>{const a=w.after&&wk(w.after);return a&&sessions().filter(s=>s.wid===a.id).length<2?a:null};

/* ---------- views ---------- */
let view='today',sel=null,plan={},ed=null,doneId=null;
const live=()=>!$('run').hidden;
const col=i=>'c'+i%5;
function flag(w){return`<div class="flag">${w.groups.map((g,i)=>{const m=Math.max(...g.rounds.map(r=>r.w));return`<div class="${col(i)}"><h2>${esc(g.n)}</h2>${g.ex.map(x=>`<p>${esc(ex(x).n)}</p>`).join('')}<div class="bars" title="${g.rounds.map(r=>r.w+' seconds, '+r.reps+' reps').join('; ')}">${g.rounds.map(r=>g.ex.map(()=>`<i style="height:${r.w/m*100}%"></i>`).join('')).join('')}</div></div>`}).join('')}</div>`}
// While a joint is marked sore on Today, lifting and core workouts that would load it are marked too.
const waits=w=>!!P().hurt&&!w.care&&(w.easy?w.loads===P().hurt:w.spares!==P().hurt);
// Sections of the Workouts tab: heading, short label for the jump buttons, which workouts go in it.
const KINDSOF=[['Lifting days','Lifting',q=>!q.easy&&!q.care&&!q.burn&&!q.set&&!q.dance],['Joints: calm and strengthen','Joints',q=>q.care],['Quick lifts','Quick lifts',q=>q.set==='quick'],['One weight, no bar','One weight',q=>q.set==='one'],['Circuits','Circuits',q=>q.set==='circuit'],['Dance and plyo','Dance',q=>q.dance],['Core burns','Core',q=>q.burn],['Recovery days','Recovery',q=>q.easy]];
const cur=()=>wk(sel)||wk(sessions().find(s=>wk(s.wid)&&!wk(s.wid)?.easy&&!wk(s.wid)?.care&&!wk(s.wid)?.burn&&!wk(s.wid)?.dance)?.wid)||workouts()[0];
const V={
workouts(){const w=cur();if(!w)return`<div class="wrap"><h1>No workouts yet</h1><p class="muted" style="margin:10px 0 18px">Start with a heavy, medium, light shape and pick your lifts.</p><button class="main" data-a="new">New workout</button></div>`;
 const l=sessions().find(s=>s.wid===w.id),r=w.groups[0].rounds;
 return`<div class="wrap"><h1>${esc(w.name)}</h1><p class="muted" style="margin-top:6px">${mins(withWarm(w))} minutes${withWarm(w)!==w?' with the warm-up':''}, ${setsOf(w)} sets. ${w.note?esc(w.note):w.easy?'Light and slow, for days when you are too sore to lift.':r.map(q=>q.reps).join(', ')+' reps in '+r.map(q=>q.w).join(', ')+' seconds.'}${l?' Last done '+day(l.at)+'.':''}</p>${waits(w)?`<p style="margin-top:8px"><b>Leave this one for later.</b> It may load the area you marked as sore. Tap "It has settled" on Today when you feel better.</p>`:''}${first2(w)?`<p style="margin-top:8px"><b>Do "${esc(first2(w).name)}" twice first.</b> Move up when it feels easy and nothing is sore the next morning.</p>`:''}</div>
 ${flag(w)}<button class="main start" data-a="setup">${noLoad(w)?'Get ready to start':'Set weights and start'}</button>
 <div class="wrap"><div class="row" style="margin-top:14px"><button data-a="edit" data-id="${esc(w.id)}">Edit exercises and times</button><button data-a="dup" data-id="${esc(w.id)}">Duplicate</button></div>
 <h2 style="margin-top:36px">Pick a workout</h2><div class="chips">${KINDSOF.map(([,l,f],i)=>{const n=workouts().filter(f).length;return n?`<button class="chip" data-a="jump" data-i="${i}">${l}<small>${n}</small></button>`:''}).join('')}</div>
 ${KINDSOF.map(([h,,f],i)=>{const a=workouts().filter(f);return a.length?`<div class="sec" id="sec${i}"><h2 tabindex="-1">${h}</h2>${a.map(q=>`<div class="wk"><button data-a="pick" data-id="${esc(q.id)}" ${q.id===w.id?'aria-current="true"':''}><span class="mini">${q.groups.map((g,i)=>`<i class="${col(i)}"></i>`).join('')}</span><span><b>${esc(q.name)}</b><br><span class="muted" style="font-weight:400;font-size:15px">${mins(withWarm(q))} min. ${waits(q)?'<b>Wait until it settles.</b> ':''}${esc(q.groups.map(g=>g.ex.map(x=>ex(x).n).join(', ')).join(', '))}</span></span></button></div>`).join('')}</div>`:''}).join('')}
 <div><button data-a="new" style="margin-top:16px">New workout</button></div></div>`},
setup(){const w=cur();return`<div class="wrap"><button data-a="tab" data-v="workouts">Back</button><h1 style="margin-top:14px">${noLoad(w)?'Before you start':"Today's weights"}</h1><p class="muted" style="margin-top:6px">${w.care?`${w.must?`<b style="color:var(--ink)">${esc(w.must)}</b> `:''}${noLoad(w)?'No weights needed. ':''}Keep every move easy and stop before it hurts. Skip any move that makes the pain sharper. This is general guidance, not a diagnosis.</p><p style="margin-top:12px"><b>Do not exercise, and get emergency care,</b> for ${esc(w.er||'numbness around your groin, new trouble with your bladder or bowels, or new leg weakness')}. Call a doctor for ${esc(w.dr||'a fever, pain running down your leg, or pain that is getting worse or lasts more than two weeks')}.`:w.dance?`${w.jump?`<b style="color:var(--ink)">No hopping while anything hurts.</b> Wait until it settles, and do the no-jump sessions first. If you have a joint, bone, heart or balance problem, or you are pregnant, ask a doctor or physical therapist before you hop. `:'One foot stays on the floor the whole time. Skip this while anything hurts. '}Clear some space on a floor that is firm but not hard, like wood or a thin mat, and wear shoes if concrete is all you have. A strip of tape makes a good center line.</p><p style="margin-top:12px">${w.jump?'Any hop can be a step instead. Stop hopping when your landings get loud, your knees cave in, or something hurts. Do hop sessions at most twice a week, with two easy days between them.':'Keep the steps small, and stop if something hurts.'} I call each new move four beats early. The app plays its own drum beat, so pause any other music.`:w.burn?`${noLoad(w)?'No weights needed.':'Use one dumbbell or kettlebell you can control, or leave a weight blank to use none.'} The clock sets the pace, so stop early if your form slips. Skip any move that hurts, and stop if your low back takes over.`:w.easy?`One light dumbbell or kettlebell is enough, about ${P().unit==='kg'?'2 to 7 kilos':'5 to 15 pounds'}. Leave a weight blank to use none. It should feel easy, like a 3 or 4 out of 10. Skip any move that hurts sharply. Dark urine or bad swelling after hard training means see a doctor that day.`:noLoad(w)?'The clock sets the pace. Stop early if your form slips, and skip any move that hurts.':'Enter the total weight for each exercise, everything you are lifting added together. You can change it at any point in the workout, or leave it blank.'}</p>
 ${w.groups.map((g,i)=>`<div class="tag ${col(i)}"><h3>${esc(g.n)}</h3></div>${[...new Set(g.ex)].map(x=>bare(x)?`<div class="load"><div><b>${esc(ex(x).n)}</b><small>${esc(ex(x).intro)}</small></div></div>`:loadRow(x,plan[x])).join('')}`).join('')}
 <p style="margin:22px 0 12px">Before you start: ${P().music==='own'&&!w.dance?'play your music, turn silent mode off,':'turn your volume up'} and ${HOSTED&&'wakeLock' in navigator?'keep this app open. Your screen stays on during the workout. If it cannot, a warning shows under the timer.':`set your phone's Auto-Lock to Never (Settings, Display &amp; Brightness). If the screen locks, the calls stop.`} ${P().music==='app'&&!w.dance?'Music plays by itself and gets quieter when the coach talks.':''}</p>
 <div class="row"><button data-a="test">Test the sound</button></div></div><button class="main start" style="margin-top:20px" data-a="go">Start workout</button>`},
progress(){const ss=sessions(),by={};[...ss].reverse().forEach(s=>s.log.forEach(e=>{if(e.w!=null&&e.reps>0)(by[e.x]??={n:e.n,u:s.unit,a:{}}).a[s.id]=Math.max(by[e.x].a[s.id]||0,e.w)}));
 if(!ss.length)return`<div class="wrap"><h1>Your lifts will build up here</h1><p class="muted" style="margin:10px 0 18px;max-width:55ch">Finish a workout and every set is logged with its weight and reps. Then you can compare your first, best and latest weight for each lift.</p><button class="main" data-a="tab" data-v="today">Go to today</button></div>`;
 return`<div class="wrap"><h1>${ss.length} workout${ss.length>1?'s':''} logged</h1><table style="margin-top:18px"><thead><tr><th>Top weight</th><th>First</th><th>Latest</th><th>Best</th></tr></thead><tbody>${Object.values(by).map(b=>{const a=Object.values(b.a);return`<tr><td>${esc(b.n)}</td><td>${a[0]}</td><td>${a[a.length-1]}</td><td>${Math.max(...a)} ${esc(b.u)}</td></tr>`}).join('')}</tbody></table>
 <div class="sec"><div class="row"><h2 class="grow">History</h2><button data-a="copy">Copy as spreadsheet</button></div>${ss.map(s=>`<details><summary><b>${esc(s.name)}</b><br><span class="muted">${day(s.at)}, ${many(s.log.length,'set')}, ${Math.max(1,Math.round(s.secs/60))} min</span></summary>${sessionForm(s)}<button data-a="delses" data-id="${esc(s.id)}" style="margin:12px 0">Delete this workout</button></details>`).join('')}</div></div>`},
done(){const s=S.sessions[doneId];const v=s.log.reduce((a,e)=>a+(e.w||0)*e.reps*(ex(e.x).side?2:1),0);return`<div class="wrap"><h1>Workout done</h1><p style="margin:8px 0 18px;font-size:19px">${many(s.log.length,'set')} in ${many(Math.max(1,Math.round(s.secs/60)),'minute')}${v?', '+Math.round(v).toLocaleString()+' '+s.unit+' lifted in total':''}. Fix anything that was off.</p>${sessionForm(s)}<p class="muted" id="sy" style="margin:12px 0">${syncText()}</p><button class="main" data-a="tab" data-v="${s.plan?'today':'workouts'}">Finish</button></div>`},
sound(){const p=P(),o=(n,v,t,d)=>`<label class="opt"><input type="radio" name="${n}" id="${n}-${v}" value="${v}" ${String(p[n])===v?'checked':''}><span>${t}<small>${d}</small></span></label>`;
 return`<div class="wrap" style="max-width:680px"><h1>Sound and setup</h1>
 <fieldset><legend>Coaching</legend>${o('coach','full','Full coaching','Calls every change, explains how to do each exercise before its first set, and gives a form cue during each set.')}${o('coach','short','Calls only','Says what is next and when to go. No explanations or form tips.')}${o('coach','none','Beeps only','No voice.')}</fieldset>
 <fieldset><legend>Warm-up</legend>${o('warm','on','Start with a warm-up','About four minutes, once through, matched to the lifts that day.')}${o('warm','off','No warm-up','Workouts start with the first exercise.')}</fieldset>
 <fieldset><legend>Voice</legend>${o('voice','coach','Coach voice','Recorded, so it sounds more natural. The device voice fills in for your own exercises, or if a recording cannot load.')}${o('voice','phone','Device voice','The voice built into your phone or computer.')}${tts?o('voice','claude','Claude voice','Needs a connection and may start a beat late.'):''}</fieldset>
 <fieldset><legend>Music</legend>${o('music','app','Built-in music','Upbeat songs on lifting days and calmer ones on recovery days. It gets quieter when the coach talks.')}${o('music','own','My own music','Start it in your music app first. Silent mode on the phone mutes the beeps.')}${o('music','off','No music','Just the coach and the beeps.')}
 ${p.music==='app'?`<label class="muted" for="mvol" style="display:block;margin-top:12px">Music volume</label><input type="range" id="mvol" min="0.05" max="1" step="0.05" value="${p.mvol}"><details id="songs" style="margin-top:8px"><summary><b>${TRACKS.length} songs</b><br><span class="muted">Uncheck a song or a whole style you do not like</span></summary>${[...STYLES.map(([g,n])=>[g,n,TRACKS.filter(t=>t.g===g)]),['calm','Calmer, for recovery days',TRACKS.filter(t=>t.easy)]].map(([g,n,l])=>`<div class="song" style="margin-top:14px"><label><input type="checkbox" id="st-${g}" data-style="${g}"><h3>${n}</h3></label><span class="muted" id="sn-${g}"></span></div>${l.map(t=>`<div class="song"><label><input type="checkbox" data-song="${t.id}" ${p.skip[t.id]?'':'checked'}><span>${esc(t.n)}<small>${esc(t.by)}</small></span></label><button data-a="hear" data-id="${t.id}">Play</button></div>`).join('')}`).join('')}</details>`:''}</fieldset>
 <fieldset><legend>Beep volume</legend><input type="range" id="vol" aria-label="Beep volume" min="0" max="1" step="0.1" value="${p.vol}"></fieldset>
 <button data-a="test" class="main" style="margin-top:12px">Test the sound</button>
 <fieldset><legend>Weights</legend>${o('unit','lb','Pounds','Buttons step by 5.')}${o('unit','kg','Kilograms','Buttons step by 2.5.')}</fieldset>
 <fieldset><legend>Runs</legend>${o('dist','mi','Miles','Pace shows per mile.')}${o('dist','km','Kilometres','Pace shows per kilometre.')}</fieldset>
 <fieldset><legend>Your log</legend><p id="sy">${syncText()}</p>${HOSTED?`<div class="row" style="margin-top:12px"><button data-a="backup">Save a backup</button><button data-a="restore">Restore a backup</button></div>`:''}</fieldset></div>`},
edit(){const w=ed;const opts=x=>['Heavy lifts','Medium lifts','Light lifts','Recovery moves','Relief moves','Core burn moves','Daily plan moves','Dance combos','Warm-up and cardio moves'].map((g,i)=>`<optgroup label="${g}">${Object.entries(LIB).filter(e=>e[1].s===i).map(([k,l])=>`<option value="${k}" ${k===x?'selected':''}>${l.n}</option>`).join('')}</optgroup>`).join('')+`<optgroup label="Yours">${Object.values(S.exercises).filter(c=>!c.del).map(c=>`<option value="${esc(c.id)}" ${c.id===x?'selected':''}>${esc(c.name)}</option>`).join('')}<option value="+">Add your own…</option></optgroup>`;
 return`<div class="wrap"><div class="row"><button class="main" data-a="edone">Done</button><span class="muted">${mins(w)} minutes. Changes save as you go.</span></div>
 <label for="wn" style="display:block;margin-top:18px">Workout name</label><input id="wn" value="${esc(w.name)}" data-f="name">
 <div class="row" style="margin-top:12px"><label class="grow">Get ready, seconds<input id="wr" inputmode="numeric" data-f="ready" value="${w.ready}"></label><label class="grow">Reset between groups, seconds<input id="ws" inputmode="numeric" data-f="reset" value="${w.reset}"></label></div>
 ${w.groups.map((g,i)=>`<div class="grp"><div class="tag ${col(i)}"><input id="g${i}" aria-label="Group name" data-f="gn" data-g="${i}" value="${esc(g.n)}">${w.groups.length>1?`<button data-a="gdel" data-g="${i}">Remove</button>`:''}</div><div>
 ${g.ex.map((x,j)=>`<div class="ex"><select id="x${i}-${j}" aria-label="Exercise ${j+1}" data-f="x" data-g="${i}" data-j="${j}">${opts(x)}</select>${j?`<button data-a="xup" data-g="${i}" data-j="${j}" aria-label="Move up">↑</button>`:''}${g.ex.length>1?`<button data-a="xdel" data-g="${i}" data-j="${j}" aria-label="Remove exercise">×</button>`:''}</div>${ex(x).own?`<div class="own"><input id="on${i}-${j}" aria-label="Exercise name" data-f="on" data-x="${esc(x)}" value="${esc(S.exercises[x]?.name)}"><input id="oc${i}-${j}" aria-label="Coaching cue" placeholder="Coaching cue to say, such as keep your core tight" data-f="oc" data-x="${esc(x)}" value="${esc(S.exercises[x]?.cue)}"></div>`:''}`).join('')}
 <button data-a="xadd" data-g="${i}">Add exercise</button>
 <div class="rnd muted" style="margin:16px 0 0;font-size:14px"><span>Work, sec</span><span>Rest, sec</span><span>Reps</span></div>
 ${g.rounds.map((r,j)=>`<div class="rnd">${['w','r','reps'].map(f=>`<input id="r${i}-${j}-${f}" inputmode="numeric" aria-label="Round ${j+1} ${({w:'work seconds',r:'rest seconds',reps:'reps'})[f]}" data-f="${f}" data-g="${i}" data-j="${j}" value="${r[f]}">`).join('')}${g.rounds.length>1?`<button data-a="rdel" data-g="${i}" data-j="${j}" aria-label="Remove round ${j+1}">×</button>`:''}</div>`).join('')}
 ${Object.entries(g.reps||{}).filter(([x])=>g.ex.includes(x)).map(([x,a])=>`<p class="muted" style="font-size:14px;margin-bottom:8px">${esc(ex(x).n)} uses ${a.join(', ')} reps${side(x)}. If you change a rep count, every move uses yours.</p>`).join('')}
 <div class="row"><button data-a="radd" data-g="${i}">Add round</button>${w.groups.length>1?`<button data-a="rall" data-g="${i}">Use these times in every group</button>`:''}</div></div></div>`).join('')}
 <div class="row" style="margin-top:20px"><button data-a="gadd">Add group</button><button data-a="wdel">Delete workout</button></div></div>`}
};
/* ---------- today: picks the day's session from the log ---------- */
// Hard days never follow a hard day. A long run or any lifting workout counts as hard. The same input always gives the same day, so nothing is stored except what was done.
const DAY=864e5,noon=t=>{const d=new Date(t);d.setHours(12,0,0,0);return+d},ago=(a,b)=>Math.round((noon(b)-noon(a))/DAY);
const km=r=>r.unit==='km'?r.dist:r.dist*1.609344;
const lifting=s=>{const w=wk(s.wid);return!s.plan&&!(w?.easy||w?.care||w?.burn)&&s.log.length>5&&s.log.some(e=>!bare(e.x)&&LIB[e.x]?.s!==3)};
const past=()=>[...sessions().map(s=>({at:s.at,key:s.plan&&s.did>=.5?s.plan:'',hard:s.plan?!!s.hard&&s.did>=.34:lifting(s),ramp:s.ramp,name:s.name})),
  ...runs().filter(r=>r.secs>=2700||km(r)>=6.4).map(r=>({at:+dt(r.day)+DAY/2,key:'',hard:true,run:1,name:'your run'}))].sort((a,b)=>b.at-a.at);
const after=(list,h)=>{const l=h.find(e=>list.includes(e.key));return list[(l?list.indexOf(l.key)+1:0)%list.length]};
const BS=['b1','b2','b3'],PACE='Go fast enough that you can talk but not sing.';
function pick(at,h,hurt,sore){
  if(hurt)return{key:after(hurt==='upper'?['c1','e3']:['c1','e1'],h),why:'Gentle work only until you tell the app it has settled.'};
  const y=h.find(e=>e.hard&&ago(e.at,at)<=1&&ago(e.at,at)>=0);
  if(sore)return{key:after(BS,h),short:1,why:'You said you are sore, so today is one lap instead of two. Go at an easy pace. The strength day waits for you.'};
  if(y)return{key:after(BS,h),why:`You worked hard ${ago(y.at,at)?'yesterday':'today'}${y.run?' on your run':''}, so today is cardio and light strength. ${PACE}`};
  if(!h.length)return{key:'b1',why:`Cardio and light strength to start. Heavier lifting starts next time. ${PACE}`};
  const l=h.find(e=>e.hard);return{key:after(['p1','p2','p3'],h),hard:1,why:l?`Your last hard day was ${many(ago(l.at,at),'day')} ago, so you are ready to lift.`:'You had a lighter day, so today you lift.'}}
// After a flare-up or two weeks without lifting, weights come back in two steps: 60%, then 80%.
function rampNow(h){const p=P(),hs=h.filter(e=>e.hard&&!e.run),since=p.settled||0,n=hs.filter(e=>e.at>since&&e.ramp).length;
  if(since&&n<2&&Date.now()-since<60*DAY)return n?.8:.6;
  if(hs.length&&ago(hs[0].at,Date.now())>=14)return.6;return hs[0]?.ramp===.6?.8:1}
const lastFull=x=>{for(const s of sessions()){if(s.ramp)continue;const l=s.log.filter(e=>e.x===x&&e.w!=null&&e.reps>0);if(l.length)return Math.max(...l.map(e=>e.w))}};
const extras=()=>{const c=workouts().filter(w=>w.care&&!w.must),n={};c.forEach(w=>n[w.area]=(n[w.area]||0)+1);return c.map(w=>({id:w.id,n:w.area&&n[w.area]===1?w.area:w.name,w}))};
let add={day:'',on:[]},planned='',hurtAsk=false;
const adds=()=>{if(add.day!==ymd())add={day:ymd(),on:[]};return add.on};
const extra=a=>a.map(g=>({...g,extra:1})),once=w=>({...w,groups:w.groups.map(g=>({...g,rounds:g.rounds.slice(0,1)}))}); // body-area sessions go around once when they are added to a day
// The Core button goes through the ten core sessions in order. Doing any of them, from here or from Workouts, moves it on to the next.
const TEN=STARTERS.filter(w=>w.cycle).map(w=>w.id),cycle=()=>TEN.map(wk).filter(Boolean),coreOf=s=>s.core||(TEN.includes(s.wid)?s.wid:'');
const nextCore=()=>{const c=cycle(),l=sessions().find(coreOf);return c[(l?c.findIndex(w=>w.id===coreOf(l))+1:0)%c.length]};
// What was missed last time that session was done, as something to beat.
const lastCore=w=>{const s=sessions().find(s=>coreOf(s)===w.id);if(!s)return'';const l=s.log.filter(e=>s.core?e.core:1),sum=k=>l.reduce((a,e)=>a+Math.min(e[k],e.t),0);return sum('reps')<sum('t')?` Last time you got ${sum('reps')} of ${sum('t')} reps. Try to beat that.`:' You finished every rep last time.'};
function today(){const h=past(),p=P(),hurt=p.hurt||'',on=adds(),done=h.find(e=>ago(e.at,Date.now())===0&&(e.key||e.hard));
  const d=pick(Date.now(),h,hurt,p.sore===ymd()),T=DAILY[d.key],care=on.flatMap(i=>wk(i)?.care?extra(clone(once(wk(i)).groups)):[]),has=k=>!hurt&&on.includes(k);
  const body=T.groups.filter(g=>!g.end).map(g=>d.short?{...g,rounds:g.rounds.slice(0,1)}:g),end=T.groups.filter(g=>g.end),core=has('core')&&nextCore(),xs=core?extra(clone(core.groups)).map(g=>({...g,core:1})):[],n=sessions().filter(s=>s.plan&&s.plan!=='extra'&&!!s.hard===!!d.hard).length;
  const wu=done||p.warm==='off'?null:d.hard?WARM.lift(T,turn(n)):WARM.easy(d.key,n+Math.floor(n/2),hurt),warm=wu?[wu]:[];
  if(hurt)care.forEach(g=>g.ex=g.ex.map(x=>x==='pushup'?'wallpush':x)); // the gentler version while a joint hurts
  const groups=done?[...care,...xs]:[...warm,...care,...body,...(d.hard&&has('more')?extra(T.more):[]),...xs,...end];
  const ramp=d.hard&&!done?rampNow(h):1;
  return{d,done,hurt,ramp,hard:!!d.hard&&!done,w:{id:'daily',...(core?{core:core.id}:{}),plan:done?'extra':d.key,hard:d.hard&&!done?1:0,ramp,name:done?'Extras':T.name,easy:done||hurt?1:0,ready:30,reset:T.reset,groups}}}
const tomorrow=t=>{const h=[{at:Date.now(),key:t.done?'':t.d.key,hard:t.hard},...past()];return pick(Date.now()+DAY,h,t.hurt,false)};
const kind=k=>({p:'Strength day',b:'Cardio day',e:'Easy day',c:'Calm day'})[k[0]];
// Weights carry over from last time. They only go up when you say so. After two sessions with every rep done, the app suggests one step more.
function ready2(x){const a=[];for(const s of sessions()){const l=s.log.filter(e=>e.x===x&&e.w!=null);if(l.length&&!s.ramp)a.push({w:Math.max(...l.map(e=>e.w)),hit:l.every(e=>e.reps>=e.t)});if(a.length>1)break}return a.length>1&&a[0].w>0&&a[0].w===a[1].w&&a[0].hit&&a[1].hit?a[0].w+inc():null}
const loads=w=>[...new Set(w.groups.flatMap(g=>g.ex))].filter(x=>!bare(x));
function planWeights(t){const k=ymd()+t.w.plan+t.ramp;if(planned.split('|')[0]!==k)plan={};planned=k+'|';
  loads(t.w).forEach(x=>{if(x in plan)return;const l=lastFull(x)??last(x)?.w;if(l!=null)plan[x]=t.ramp<1&&LIB[x]?.s!==3?Math.round(l*t.ramp/inc())*inc():l})}
const week=()=>{const h=past(),a=monday(new Date());return[...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(d.getDate()+i);const e=h.filter(q=>ago(q.at,d)===0),k=e.some(q=>q.hard)?'hard':e.length?'easy':'';return`<span class="${k}${ago(d,Date.now())===0?' now':''}" ><i></i>${d.toLocaleDateString(undefined,{weekday:'narrow'})}<em>${k?(k==='hard'?', hard day':', easy day'):', nothing yet'}</em></span>`}).join('')};
const minsOf=(gs,reset)=>Math.round((gs.reduce((a,g)=>a+g.rounds.reduce((b,r)=>b+(r.w+r.r)*g.ex.length,0)+reset,0))/60);
V.today=()=>{const t=today(),{d,done,hurt,w}=t,on=adds(),m=tomorrow(t),T=DAILY[d.key],n=w.groups.length;if(n)planWeights(t);
  const chip=(id,l,min)=>`<button class="chip" data-a="add" data-id="${esc(id)}" aria-pressed="${on.includes(id)}">${esc(l)}<small>${min} min</small></button>`;
  const lift=loads(w).filter(x=>!(x in plan)),up=t.ramp===1?loads(w).filter(x=>plan[x]!=null&&ready2(x)>plan[x]):[];
  return`<div class="wrap"><div class="week">${week()}</div><p class="kind">${done?'Done for today':kind(d.key)}</p><h1>${done?(n?'Add a little more':'Nice work'):esc(T.name)}</h1>
  <p class="muted" style="margin-top:6px">${done?(n?'':'Come back tomorrow, or add something small below.'):esc(d.why)}${t.ramp<1?` Weights are set to about ${t.ramp*100}% while you ease back in.`:''}</p></div>
  ${n?`<button class="main start play" data-a="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>Play<span>${mins(w)} min</span></button>`:''}
  <div class="wrap">${n?`<div class="plan">${w.groups.map((g,i)=>`<div class="${col(i)}"><b>${esc(g.n)}</b><span>${esc([...new Set(g.ex)].map(x=>ex(x).n).join(', '))}</span></div>`).join('')}</div>`:''}
  <p style="margin-top:14px"><b>Tomorrow:</b> ${kind(m.key).toLowerCase()}, ${esc(DAILY[m.key].name.toLowerCase())}</p>
  ${loads(w).length?`<details><summary><b>Weights</b><br><span class="muted">${t.hard?(up.length?`Two good sessions in a row. Try more on: ${esc(up.map(x=>ex(x).n.toLowerCase()).join(', '))}`:lift.length?'Optional. You can also set them during the rests.':'Set from last time. Tap to change.'):'Optional. Keep them light today.'}</span></summary>${t.hard?`<p class="muted" style="margin:0 0 6px">Pick a weight you could lift 2 or 3 more times with good form. That is hard enough to build muscle.</p>`:''}${loads(w).map(x=>loadRow(x,plan[x])).join('')}</details>`:''}
  <div class="sec"><h2>Add to today</h2>${hurt?'':`<div class="chips">${d.hard&&!done?chip('more','More muscle',minsOf(T.more,60)):''}${nextCore()?chip('core','Core: '+nextCore().name,minsOf(nextCore().groups,0)):''}</div>${on.includes('core')&&nextCore()?`<p class="muted" style="margin-top:10px;font-size:14px"><b>${esc(nextCore().name)}</b>, core session ${cycle().indexOf(nextCore())+1} of ${cycle().length}. ${esc(nextCore().note)} It is hard on purpose, so you may not finish it yet. Use the easier version when your form slips, and log the reps you really got.${lastCore(nextCore())}</p>`:''}`}
  <h3 style="margin-top:18px">Something feels off?</h3><p class="muted">Add a short session for that area. It goes around once, right after the warm-up.</p><div class="chips">${extras().map(c=>chip(c.id,c.n,mins(once(c.w)))).join('')}</div>${on.map(i=>wk(i)).filter(q=>q?.care).map(q=>`<p class="muted" style="margin-top:12px;font-size:14px"><b>${esc(q.area||q.name)}:</b> ${q.must?`<b>${esc(q.must)}</b> `:''}${esc(q.note||'')}${q.er?` Get emergency care for ${esc(q.er)}. Call a doctor for ${esc(q.dr)}.`:''}</p>`).join('')}</div>
  <div class="sec"><h2>How do you feel?</h2>${hurt?`<p>Lifting is off while your ${hurt==='upper'?'neck, shoulder or arm':'back, hip or leg'} is sore.</p><div class="row" style="margin-top:12px"><button class="main" data-a="settled">It has settled</button></div>`
   :hurtAsk?`<p>Where does it hurt?</p><div class="chips"><button class="chip" data-a="hurt" data-v="lower">Back, hip or leg</button><button class="chip" data-a="hurt" data-v="upper">Neck, shoulder or arm</button><button class="chip" data-a="hurtask">Cancel</button></div>`
   :`<p class="muted">Skip this if you feel fine.</p><div class="chips">${d.hard||p0()||d.key[0]==='b'?`<button class="chip" data-a="sore" aria-pressed="${p0()}">Just sore or tired</button>`:''}<button class="chip" data-a="hurtask">A joint hurts</button></div>`}
  <p class="muted" style="margin-top:16px;font-size:14px">Stop any move that causes sharp pain. ${hurt?'Get emergency care for numbness around your groin, new trouble with your bladder or bowels, or new weakness. ':''}Get medical help before doing neck work if you have dizziness, fainting, trouble walking, or numb or weak arms, or after a neck injury. This is general guidance and does not replace a physical therapist.</p></div></div>`};
// Gets the voice and first song on the way before Play is pressed.
let warmed='';const warm=()=>{const t=today(),k=ymd()+t.w.plan+adds();if(k===warmed||!t.w.groups.length)return;warmed=k;fetchVoice(t.w);if(P().music==='app'&&!Music.on){tuneIn();Music.ready(calm(t.w))}};
const p0=()=>P().sore===ymd();

/* ---------- runs ---------- */
const DR=KEY+'-draft';let draft={},editing=null;try{draft=JSON.parse(localStorage.getItem(DR))||{}}catch{}
const saveDraft=()=>{try{localStorage.setItem(DR,JSON.stringify(draft))}catch{}};
const ymd=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const runs=()=>Object.values(S.runs).filter(r=>!r.del).sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:b.u-a.u);
const far=r=>r.unit===P().dist?r.dist:P().dist==='mi'?r.dist/1.609344:r.dist*1.609344;
const dist=n=>(Math.round(n*100)/100).toLocaleString()+' '+P().dist;
const clockOf=t=>{t=Math.round(t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=String(t%60).padStart(2,'0');return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s};
const pace=r=>r.secs?clockOf(r.secs/far(r))+' per '+P().dist:'';
const monday=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-(x.getDay()+6)%7);return x};
V.runs=()=>{const rs=runs(),d=draft,weeks=[...Array(6)].map((_,i)=>{const a=monday(new Date());a.setDate(a.getDate()-7*i);const b=new Date(a);b.setDate(b.getDate()+7);const m=rs.filter(r=>dt(r.day)>=a&&dt(r.day)<b);return{a,n:m.length,t:m.reduce((q,r)=>q+far(r),0)}}),mx=Math.max(...weeks.map(w=>w.t),.01);
 const f=(k,l,ph,mode='numeric')=>`<label>${l}<input id="run-${k}" data-r="${k}" inputmode="${mode}" placeholder="${ph}" value="${esc(d[k])}"></label>`;
 return`<div class="wrap"><h1>${editing?'Edit run':'Log a run'}</h1><div class="runf">
 <label class="big">Distance (${P().dist})<input id="run-dist" data-r="dist" inputmode="decimal" placeholder="3.1" value="${esc(d.dist)}"></label>
 <div class="tm">${f('h','Hours','0')}${f('m','Minutes','28')}${f('s','Seconds','30')}</div>
 <label>Day<input id="run-day" data-r="day" type="date" value="${esc(d.day||ymd())}"></label>
 <label>How it felt, route, anything else<input id="run-note" data-r="note" value="${esc(d.note)}"></label></div>
 <p id="re" role="alert" style="font-weight:600"></p>
 <div class="row" style="margin-top:12px"><button class="main grow" data-a="runsave">Save run</button>${editing?'<button data-a="runcancel">Cancel</button>':''}</div>
 ${rs.length?`<div class="sec"><h2>Weekly distance</h2>${weeks.map((w,i)=>`<div class="wkb"><span>${i?w.a.toLocaleDateString(undefined,{month:'short',day:'numeric'}):'This week'}</span><div><i style="width:${w.t/mx*100}%"></i></div><b>${dist(w.t)}</b></div>`).join('')}</div>
 <div class="sec"><h2>Your runs</h2>${rs.map(r=>`<div class="wk"><div style="flex:1"><b style="font-size:20px">${dist(far(r))}</b>${r.secs?` in ${clockOf(r.secs)}`:''}<br><span class="muted">${dt(r.day).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}${r.secs?', '+pace(r):''}${r.note?'. '+esc(r.note):''}</span></div><button data-a="runedit" data-id="${esc(r.id)}">Edit</button><button data-a="rundel" data-id="${esc(r.id)}" aria-label="Delete run">×</button></div>`).join('')}</div>`:`<p class="muted" style="margin-top:28px">Your runs, pace and weekly distance will show here after the first one.</p>`}</div>`};
document.addEventListener('input',e=>{const k=e.target.dataset.r;if(k){draft[k]=e.target.value;saveDraft()}});
function loadRow(x,w){const l=last(x);return`<div class="load"><div><b>${esc(ex(x).n)}</b>${l?`<small>Last time ${l.w} ${esc(l.unit)}${ex(x).s===3?'. Light is right.':ready2(x)?`. Every rep done twice in a row. Try ${ready2(x)}?`:''}</small>`:''}</div>${stepper('w:'+x,w,'Weight for '+ex(x).n)}</div>`}
const stepper=(k,v,l)=>`<div class="step"><button data-a="dec" data-k="${esc(k)}" aria-label="Less">−</button><input id="s-${esc(k)}" data-s="${esc(k)}" inputmode="decimal" aria-label="${esc(l)}" value="${v??''}"><button data-a="inc" data-k="${esc(k)}" aria-label="More">+</button></div>`;
function sessionForm(s){const by={};s.log.forEach((e,i)=>(by[e.x]??=[]).push([e,i]));return Object.values(by).map(a=>`<b>${esc(a[0][0].n)}</b><div class="sets">${a.map(([e,i])=>`<span>${bare(e.x)&&e.w==null?'':`<input id="${esc(s.id)}-${i}-w" aria-label="Weight, set ${e.r+1}" inputmode="decimal" data-f="sw" data-id="${esc(s.id)}" data-i="${i}" value="${e.w??''}" placeholder="${esc(s.unit)}"><b>×</b>`}<input id="${esc(s.id)}-${i}-r" aria-label="Reps, set ${e.r+1}" inputmode="numeric" data-f="sr" data-id="${esc(s.id)}" data-i="${i}" value="${e.reps}"></span>`).join('')}</div>`).join('')+`<label>Notes<textarea id="${esc(s.id)}-n" rows="2" data-f="sn" data-id="${esc(s.id)}">${esc(s.note)}</textarea></label>`}
function draw(top){$('app').innerHTML=V[view]();if(view==='sound')showStyles();const t=['today','runs','progress','sound'].includes(view)||view==='done'?view:'workouts';document.querySelectorAll('#nav button').forEach(b=>b.dataset.v===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));if(top)scrollTo(0,0);if(view==='today'&&!live())setTimeout(warm,300)}
function go(v){if(v!=='sound'&&v!=='setup'&&v!=='done')endPreview();view=v;const h=['workouts','runs','progress','sound'].includes(v)?'#'+v:'#today';if(location.hash!==h)try{history.replaceState(null,'',h)}catch{}draw(true)}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(V[h]&&!live()&&h!==view)go(h)});
let undo=null,tt;
function toast(m,u){undo=u;$('toast').innerHTML=`<span>${esc(m)}</span>${u?'<button data-a="undo">Undo</button>':''}`;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,6000)}

/* ---------- sound ---------- */
let ac,tts=null,sayId=0;const raws={},bufs={};
window.claude?.use('tts').then(t=>{tts=t;if(t&&view==='sound')quietDraw()}).catch(()=>{});
const setSession=()=>{try{if(navigator.audioSession)navigator.audioSession.type=P().music==='own'?'ambient':'playback'}catch{}};
const resume=()=>{try{ac.resume().catch(()=>{})}catch{}};
// The only place the audio context is made. Anything that keeps playing (not one-off cues) must restart on the new one here.
function newAudio(){const old=ac;ac=new(window.AudioContext||window.webkitAudioContext)();ac.onstatechange=()=>{if(ac?.state!=='running'&&live()&&!run?.paused)heal()};try{Music.use(ac)}catch{}try{old?.close().catch(()=>{})}catch{}}
function wakeAudio(){setSession();try{if(!ac)newAudio();if(ac.state!=='running')resume()}catch{}}
// iPhones cut the sound when you leave the app. On return the context may stay stopped, or say "running" while its clock stands still.
// heal() restarts it, then repeats what was missed. If the phone wants a tap first, a note asks for one and any tap brings the sound back.
let healing=false,kicking=false,dead=false; // kicking = restarting right now, so new calls would be lost
const ticking=async()=>{const c=ac,t=c.currentTime;await wait(150);return c===ac&&c.state==='running'&&c.currentTime>t};
const setDead=v=>{dead=v;const e=$('ra');if(e)e.textContent=v?'The sound is off. Tap anywhere to bring it back.':''};
async function heal(back){if(!ac||healing||document.visibilityState!=='visible')return;healing=true;let ok=false,lost=dead;
  try{setSession();
    // Safari can also come back "running" but silent, so there a return always gets a full stop and start.
    if(back&&navigator.audioSession)lost=true;else ok=await ticking();
    if(!ok)lost=kicking=true;
    for(let i=0;!ok&&i<5;i++){if(ac.state==='running'){try{await Promise.race([ac.suspend(),wait(300)])}catch{}}resume();await wait(100+i*150);ok=await ticking()}
  }catch{}
  healing=kicking=false;if(document.visibilityState!=='visible')return;
  setDead(!ok);if(ok&&lost)catchUp()}
// Speech that began since you came back, on this same audio, carries on by itself once the sound runs. Saying it again would stutter.
let said={},backAt=0;
const carriesOn=()=>talking&&said.ac===ac&&said.i===run.i&&said.at>=backAt;
// Says where the workout is now, in place of calls that were lost.
function catchUp(){if(!run||run.paused||!live()||carriesOn())return;const s=list[run.i],left=(run.endAt-Date.now())/1000,n=nextWork(run.i);
  if(s.d-left<3)return announce();if(left<4||beatOf(s))return;
  if(s.k==='work')return say(nameP(s.x),...repsP(s));
  const head=[w$(s.k==='rest'?'Rest. Next up:':'Get ready. First up:',s.k==='rest'?'rest':'ready'),...nextP(n)];say(...(left<15?head:explain(head,n,left)))}
addEventListener('click',()=>{if(!ac)return;if(dead){try{newAudio()}catch{return}resume();heal()}else if(ac.state!=='running')resume()},true);
function beep(f,len,at=0,v=1){if(!ac||!P().vol)return;try{const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(P().vol*v,t+.01);g.gain.setValueAtTime(P().vol*v,t+len-.03);g.gain.linearRampToValueAtTime(0,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len)}catch{}}
const snd={go(){beep(1175,.6)},rest(){beep(520,.22);beep(390,.35,.26)},tick(){beep(880,.12)},hold(){beep(698,.4)},off(){beep(494,.12);beep(392,.28,.15)},swap(){beep(780,.15);beep(1040,.25,.18)},done(){[523,659,784,1047].forEach((f,i)=>beep(f,i>2?.7:.18,i*.2))}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let node,talking=false;
const setTalking=v=>{talking=v;Music.duck(v)};
function hush(){sayId++;setTalking(false);try{speechSynthesis.cancel();speechSynthesis.resume()}catch{}try{tts?.stop()}catch{}try{node?.stop()}catch{}}
// Recorded lines: 'deadlift.how' is the line "how" in clips/deadlift.mp3. voice.js says where each line sits in its file.
const line=k=>{if(!k||P().voice!=='coach'||typeof VOICE==='undefined')return;const i=k.indexOf('.'),f=k.slice(0,i),at=VOICE[f]?.at[k.slice(i+1)];return at&&{f,at}};
const getFile=f=>raws[f]??=fetch('clips/'+f+'.mp3?v='+VOICE[f].v).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete raws[f];throw e});
// Decoded at the recording's own rate, which halves the memory it takes.
const decode=b=>{try{return new OfflineAudioContext(1,1,24000).decodeAudioData(b)}catch{return ac.decodeAudioData(b)}};
const getClip=f=>bufs[f]??=getFile(f).then(b=>decode(b.slice(0))).then(b=>{delete raws[f];return b}).catch(e=>{delete bufs[f];throw e});
const filesFor=w=>typeof VOICE==='undefined'||P().voice!=='coach'||P().coach==='none'?[]:['words',P().unit,...(w.groups.some(g=>g.ex.some(x=>ex(x).hold))?['holds']:[]),...(dancing(w)?['beat']:[]),...new Set(w.groups.flatMap(g=>g.ex))].filter(f=>VOICE[f]);
const fetchVoice=w=>filesFor(w).forEach(f=>bufs[f]||getFile(f).catch(()=>{}));
const loadVoice=w=>filesFor(w).forEach(f=>getClip(f).catch(()=>{}));
async function clip({f,at},me){try{const b=await Promise.race([getClip(f),wait(3000).then(()=>{throw 0})]);if(me!==sayId)return true;
  for(let i=0;ac.state!=='running';i++){if(i>9)return false;await wait(100);if(me!==sayId)return true} // no sound: the device voice may still work
  await new Promise(r=>{node=ac.createBufferSource();node.buffer=b;node.connect(ac.destination);node.onended=r;node.start(0,Math.max(0,at[0]-.03),at[1]+.08)});return true}catch{return false}}
const phone=t=>new Promise(r=>{try{const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=1.05;u.onend=u.onerror=r;speechSynthesis.speak(u);setTimeout(r,2500+t.length*90)}catch{r()}});
// iPhones only allow device speech that first begins inside a tap, so a silent one goes out on the first tap in case it is needed later.
let unlocked=false;
function unlock(){if(unlocked||P().voice!=='coach'||P().coach==='none')return;unlocked=true;first=false;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch{}}
// parts: [text, line key?, 1 = leave it out if the coach voice has no recording]. A new call always replaces the one speaking.
const heard=parts=>parts.filter(([t,k,opt])=>t&&!(opt&&P().voice==='coach'&&!line(k)));
const secs=parts=>heard(parts).reduce((a,[t,k])=>a+(line(k)?.at[1]??t.length/13)+.1,0);
async function say(...parts){hush();if(P().coach==='none')return;const me=sayId;said={ac,i:run?.i,at:performance.now()};setTalking(true);if(!first)await wait(80);first=false;
  const q=[];for(const[t,k]of heard(parts)){const u=line(k);if(!u&&q.length&&!q[q.length-1][1])q[q.length-1][0]+=' '+t;else q.push([t,u])}
  for(let i=0;i<q.length;i++){let[t,u]=q[i];if(me!==sayId)return;if(u&&await clip(u,me))continue;if(me!==sayId)return;
    if(u){t=q.slice(i).map(p=>p[0]).join(' ');i=q.length} // a recording would not load, so the device voice says the rest
    if(P().voice==='claude'&&tts){try{await tts.speak(t,{language:'en',rate:1.05});continue}catch{if(me!==sayId)return}}
    await phone(t)}
  if(me===sayId)setTalking(false)}
let first=true; // the first device-voice line is not delayed, so it still counts as inside the tap

/* ---------- music ---------- */
const calm=w=>!!(w.easy||w.care),tuneIn=()=>Music.set({vol:P().mvol,skip:P().skip});
function playMusic(){tuneIn();if(P().music==='app'&&run&&!run.paused&&!run.mute&&!dancing(run.w))Music.play(calm(run.w));showMusic()}
function showMusic(){$('mu').hidden=P().music!=='app'||!!run&&dancing(run.w);$('mb').textContent=run?.mute?'Music on':'Music off';$('mn').textContent=run?.mute?'':Music.now?.n||''}
Music.onchange(()=>{showMusic();if(view==='sound')document.querySelectorAll('[data-a=hear]').forEach(b=>b.textContent=Music.only===b.dataset.id?'Stop':'Play')});
const inStyle=g=>TRACKS.filter(t=>g==='calm'?t.easy:t.g===g);
function showStyles(){for(const b of document.querySelectorAll('[data-style]')){const l=inStyle(b.dataset.style),n=l.filter(t=>!P().skip[t.id]).length;b.checked=n>0;b.indeterminate=n>0&&n<l.length;$('sn-'+b.dataset.style).textContent=n+' of '+l.length}}
let testing;const endPreview=()=>{clearTimeout(testing);if(!live()&&Music.on)Music.stop()};

/* ---------- dance: moves called on the beat ---------- */
// A combo is an eight-count lead-in, then one move for every eight counts, going around seq until the set ends. Each new move is called on count five of the one before.
const beatOf=s=>s?.k==='work'?ex(s.x).beat:null,dancing=w=>w.groups.some(g=>g.ex.some(x=>ex(x).beat));
const moveAt=(s,p)=>{const b=beatOf(s);return p>=0&&p<Math.floor(s.d/b.e+1e-6)-1?b.seq[p%b.seq.length]:null};
const COUNT=['five','six','seven','eight'];
// The word for beat n of a combo, if any: the first move and the count-in, then each change.
const callAt=(s,n)=>{const p=Math.floor(n/8)-1,b=n%8;if(p<0)return b===1?moveAt(s,0):b>3?COUNT[b-4]:null;const m=moveAt(s,p+1);return b===4&&m&&m!==moveAt(s,p)?m:null};
let words=[],beatBuf=null,shown='';
const stepEl=()=>{const s=list[run.i];return s.d-(run.paused?run.remain:run.endAt-Date.now())/1000};
function endBeat(){Beat.quiet();words.forEach(w=>{try{w.stop?w.stop():clearTimeout(w)}catch{}});words=[];shown=''}
// Runs a few times a second. Between combos it keeps a quiet version of the same beat going.
function beats(){if(!run||!dancing(run.w))return;const s=list[run.i],b=beatOf(s),e=(b||ex(list.slice(run.i).find(q=>beatOf(q))?.x||list.findLast(q=>beatOf(q)).x).beat).e,T=e/8,i=run.i,c=P().coach!=='none';
  const vol=(P().music==='app'?P().mvol:.5)*(b?.9:talking?.3:.6);
  if(b&&c&&line('beat.five'))getClip('beat').then(v=>beatBuf=v).catch(()=>{});else beatBuf=null;
  Beat.run(ac,run.at+'/'+i,stepEl(),T,vol,n=>n*T>s.d-.05?null:{soft:!b,lead:b&&n<8,fill:b&&n>=8&&moveAt(s,Math.floor(n/8))!==moveAt(s,Math.floor(n/8)-1)},b&&c?(n,t)=>{
    const k=callAt(s,n);if(!k)return;const u=line('beat.'+k);
    if(u&&beatBuf){words.push(Beat.word(beatBuf,u.at,t));if(words.length>12)words.shift();return}
    if(MOVES[k])words.push(setTimeout(()=>{if(run&&run.i===i&&!run.paused)say([MOVES[k].n+'.'])},(t-ac.currentTime)*1000))}:null)}
const FOOT='M0-21C9-21 11-12 9-3C8 3 9 8 8 14C7 21-6 21-7 14C-8 8-6 4-8-3C-10-12-8-21 0-21Z';
const feet=(id,m,big)=>`<circle class="pl" cx="100" cy="100" r="99"/><line class="mid" x1="100" y1="34" x2="100" y2="${big?146:166}"/><path class="f" id="${id}l" d="${FOOT}"/><path class="f" id="${id}r" d="${FOOT}"/>${big?[...Array(8)].map((_,i)=>`<circle class="c" cx="${58+i*12}" cy="164" r="4.5"/>`).join('')+'<text id="ftt" x="100" y="187" font-size="15"></text><text id="ftc" x="100" y="28" font-size="22"></text>':''}`;
function place(id,m,n,big){const f=MOVES[m].f[n%MOVES[m].f.length],cy=big?90:100;[['l',0,-1],['r',3,1]].forEach(([q,o,flip])=>{const e=$(id+q);if(!e)return;e.style.transform=`translate(${100+f[o]*24}px,${cy+f[o+1]*24}px) scale(${flip*(f[o+2]?.85:1)},${f[o+2]?.85:1})`;e.classList.toggle('up',!!f[o+2])})}
// Draws the feet for the beat we are on. In a rest it shows the moves that come next, at the same speed.
function showFeet(){if(!run||!live())return;const s=list[run.i],b=beatOf(s);
  if(b){const n=Math.max(0,Math.floor(stepEl()/(b.e/8)+.02)),k=run.i+'/'+n;$('ftt').textContent=Math.max(0,Math.ceil(s.d-stepEl()))+' s left';if(k===shown)return;shown=k;
    const p=Math.floor(n/8)-1,m=moveAt(s,Math.max(0,p));if(!m)return;const nx=moveAt(s,Math.max(0,p)+1);
    place('ft',m,p<0?MOVES[m].f.length-1:n%8,1);$('ftc').textContent=p<0?(n%8>3?n%8+1:'Get set'):n%8+1;
    document.querySelectorAll('#ft .c').forEach((c,i)=>c.classList.toggle('on',i<=n%8));
    if($('rh').textContent!==MOVES[m].n)$('rh').textContent=MOVES[m].n;const t=p<0?'First move':nx?'Next: '+MOVES[nx].n:'Last eight';if($('rs').textContent!==t)$('rs').textContent=t}
  else{const j=nextWork(run.i),q=j>=0&&beatOf(list[j]);if(!q||!$('nx0l'))return;const n=Math.floor(stepEl()/(q.e/8));if(n!==shown){shown=n;[...new Set(q.seq)].forEach((m,i)=>place('nx'+i,m,n))}}}
(function frame(){requestAnimationFrame(frame);if(run&&!run.paused&&dancing(run.w))showFeet()})();
const nextFeet=j=>`<div class="next">${[...new Set(beatOf(list[j]).seq)].map((m,i)=>`<div><svg class="feet" viewBox="0 0 200 200" aria-hidden="true">${feet('nx'+i,m)}</svg>${MOVES[m].n}</div>`).join('')}</div>`;

/* ---------- running a workout ---------- */
let list=[],lock=null,lastTick=0,checked=0,drawn=-1;
const unitSay=()=>P().unit==='kg'?'kilos':'pounds';
const nextWork=i=>{for(let j=i+1;j<list.length;j++)if(list[j].k==='work')return j;return-1},prevWork=i=>{for(let j=i-1;j>=0;j--)if(list[j].k==='work')return j;return-1};
const firstTime=j=>list.findIndex(s=>s.k==='work'&&s.x===list[j].x)===j;
const count=s=>ex(s.x).time?s.d+' seconds'+(ex(s.x).side===1?', half each side':''):s.reps+' reps'+side(s.x);
// Spoken parts
const w$=(t,k,f='words')=>[t,f+'.'+k],nameP=(x,end='.')=>[ex(x).n+end,x+'.name'];
const repsP=s=>beatOf(s)?[]:ex(s.x).time?[w$('Keep going until I call time.','keep')]:[w$(s.reps+' reps'+(ex(s.x).side?'':'.'),'r'+s.reps),...(ex(s.x).side?[w$('each side.','side')]:[])];
const nextP=j=>{const s=list[j],w=run.weights[s.x];return[nameP(s.x),...repsP(s),...(w!=null?[['At '+w+' '+unitSay()+'.',P().unit+'.'+w,1]]:[])]};
// The full explanation comes before an exercise's first set if it fits in the seconds left. Otherwise the short one does.
const explain=(head,j,left)=>{const x=list[j].x,e=ex(x),how=[e.how,x+'.how'];if(P().coach!=='full')return head;if(!firstTime(j))return e.beat?[...head,[e.cues[list[j].r%e.cues.length],x+'.cue'+list[j].r%e.cues.length]]:head;
  return[...head,e.how&&secs([...head,how])+3.5<=left?how:[e.intro,x+'.intro']]};
const cueOf=s=>{const c=ex(s.x).cues;return c.length?c[s.r%c.length]:''};
async function stayAwake(){if(!run||run.paused)return;try{lock=await navigator.wakeLock.request('screen');$('rw').textContent=''}catch{if(document.visibilityState==='visible')$('rw').textContent='Your screen may lock and stop the sound. Set Auto-Lock to Never.'}}
function openRun(){list=steps(run.w);$('run').hidden=false;$('nav').hidden=$('top').hidden=true;drawn=-1;showMusic();$('st').innerHTML=list.map(s=>`<i class="${s.k==='work'?'':'r'}" style="flex:${s.d}"></i>`).join('');paint()}
function begin(w){w=clone(w||withWarm(cur()));run={w,i:0,remain:0,endAt:0,paused:false,weights:{...plan},log:{},ms:0,at:Date.now()};wakeAudio();endPreview();list=steps(w);lastTick=checked=Date.now();unlock();loadVoice(w);run.endAt=Date.now()+list[0].d*1000;openRun();playMusic();announce();stayAwake();saveRun()}
function announce(){const s=list[run.i],n=nextWork(run.i);
  if(beatOf(s)){hush();return}
  if(s.k==='work'){snd.go();say(w$('Go.','go'),...repsP(s))}
  else if(s.k==='rest'){snd.rest();say(...explain([w$('Rest. Next up:','rest'),...nextP(n)],n,s.d))}
  else if(s.k==='reset'){snd.rest();const g=run.w.groups[s.g],b=run.w.groups[s.g-1].n,xs=[...new Set(g.ex)];
    const head=[[b+' group done.','words.g-'+b,1],g.ex.every(bare)?w$('Rest. Next up:','rest'):w$('Catch your breath, and reset your weights. Next up:','breath'),...xs.flatMap((x,i)=>i&&i===xs.length-1?[w$('and','and'),nameP(x)]:[nameP(x)])];
    say(...(s.d<50?explain(head,n,s.d):head))}
  else say(...explain([w$('Get ready. First up:','ready'),...nextP(n)],n,s.d))}
// When to hold and ease off in a set of held reps, in seconds from its start. Empty if the holds don't fit the set's time.
// Each side starts with 3 seconds to get into place. Spare time in a rep goes mostly to moving into the hold.
const holdPlan=s=>{const e=ex(s.x),h=e.hold;if(s.k!=='work'||!h)return[];
  const sides=e.side===1?2:1,len=s.d/sides,n=s.reps*(e.side===2?2:1),spare=(len-3)/n-h;if(spare<1)return[];
  return[...Array(sides*n)].map((_,i)=>{const r=i%n,on=Math.floor(i/n)*len+3+r*(h+spare)+spare*.6;return{on,off:on+h,r,n,h}})};
// Every hold gets sounds. Long holds are also called by voice each time, short ones only for the first rep on each side.
const AROUND=['Front','Back','Left side','Right side'];
function holdCalls(s,x){const way=ex(s.x).around;for(const{on,off,r,n,h}of holdPlan(s)){const talk=!way&&(h>=10||!r),left=n-r-1;
  if(way&&x(s.d-on+2)){const a=AROUND[r%4];say(w$(a+'.',a.split(' ')[0].toLowerCase(),'holds'))} // two seconds ahead, to get your hand there
  if(x(s.d-on)){snd.hold();if(talk)say(w$('Hold.','hold','holds'))}
  // The last hold on a side runs into the switch or rest sound, which ends it.
  if(left&&x(s.d-off)){snd.off();if(talk)say(h<10?w$('And ease off.','off','holds'):left>1?w$('Ease off, and again.','again','holds'):w$('Ease off. One more.','more','holds'))}}}
// Form cues come 8 seconds in, or for short holds once the first one has been called.
const cueAt=s=>{const p=holdPlan(s)[0];return p&&ex(s.x).around?p.on+.8:p&&p.h<10?p.off+1.6:8};
function events(s,was,now){if(beatOf(s))return; // the beat has its own calls
  const x=t=>was>t&&now<=t,n=nextWork(run.i);
  if(s.k==='work'&&P().coach==='full'&&s.d>=20&&x(s.d-cueAt(s))){const c=s.r%Math.max(1,ex(s.x).cues.length);say([cueOf(s),s.x+'.cue'+c])}
  if(s.k==='work'&&ex(s.x).side===1&&x(s.d/2)){snd.swap();say(w$('Switch sides.','swap'))}
  if(s.k==='work'&&P().coach==='full'&&run.w.groups[s.g].cue2&&ex(s.x).cues.length>1&&x(s.d-(holdPlan(s)[0]?.h<10?35:32)))say([ex(s.x).cues[1],s.x+'.cue1']);
  holdCalls(s,x);
  if(s.k==='reset'&&s.d>=50&&x(35))say(...explain([w$('Thirty seconds. First up:','thirty'),...nextP(n)],n,35));
  // The ten-second call never cuts off an explanation. The last three beeps still play.
  if(x(10)&&s.d>=20&&!(s.k==='work'&&ex(s.x).around)&&s.k!=='ready'&&(s.k==='work'||!talking))s.k==='work'?say(w$('Ten seconds.','ten')):say(w$('Ten seconds. Get set for','set'),nameP(list[n].x));
  if(x(3)||x(2)||x(1))snd.tick()}
// Warm-up moves are not logged.
const counted=s=>s.k==='work'&&!run.w.groups[s.g].warm;
function logSet(i){const s=list[i];if(counted(s))run.log[i]??={w:run.weights[s.x]??null,reps:s.reps}}
function step(d,quiet){const s=list[run.i];if(d>0)logSet(run.i);
  endBeat();let i=run.i+d;if(i<0)i=0;if(i>=list.length){finish();return false}
  run.i=i;if(list[i].k==='work')delete run.log[i];
  const base0=quiet?run.endAt:Date.now();run.endAt=base0+list[i].d*1000;run.remain=list[i].d*1000;
  if(!quiet){lastTick=Date.now();paint();if(!run.paused)announce();else hush()}saveRun();return true}
function tick(){if(!run||run.paused||!live())return;const now=Date.now(),was=(run.endAt-lastTick)/1000,gap=now-lastTick;
  if(gap>300000){run.remain=Math.max(1000,run.endAt-lastTick);run.paused=true;lastTick=now;hush();endBeat();Music.pause();saveRun();paint();toast('Paused, because you were away for over five minutes');return}
  run.ms+=gap;lastTick=now;let moved=false;
  while(now>=run.endAt){if(!step(1,true))return;moved=true}
  if(moved){paint();if(!kicking||dead)announce()}else{if(!kicking||dead)events(list[run.i],was,(run.endAt-now)/1000);clock()}
  beats();if(now-checked>3000){checked=now;heal()}
  if(run)run.remain=run.endAt-now;if(now%2000<250)saveRun()}
setInterval(tick,200);
function clock(){const s=list[run.i],ms=run.paused?run.remain:run.endAt-Date.now(),t=Math.max(0,Math.ceil(ms/1000)),q=t>=100?Math.floor(t/60)+':'+String(t%60).padStart(2,'0'):t;
  if($('dn').textContent!==String(q)){$('dn').textContent=q;$('dn').setAttribute('font-size',String(q).length>3?68:94)}
  if(s.k==='work'&&ex(s.x).side===1)$('dt').textContent=ms>s.d*500?'First side':'Second side';
  if(s.k==='work'&&ex(s.x).hold){const p=holdPlan(s),at=s.d-ms/1000,i=p.findIndex(h=>at<h.off),h=p[i];if(h)$('db').textContent=at<h.on?(ex(s.x).around&&at>h.on-2?'Next: '+AROUND[h.r%4].split(' ')[0].toLowerCase():h.r?'Ease off':'Get set'):ex(s.x).around?AROUND[h.r%4]:`Hold ${h.r+1} of ${h.n}`}
  document.querySelector('#disc .pr').setAttribute('stroke-dasharray',Math.max(0,Math.min(100,ms/s.d/10))+' 100')}
// The weight for the exercise on screen: the one being done, or the next one during a rest. It stays in place when that set starts, so typing is not cut off.
function weightNow(x){const k=$('rk'),id=bare(x)?'':x;if(k.dataset.x!==id){k.dataset.x=id;const l=id&&last(x);
    k.innerHTML=id?`<div><b>${esc(ex(x).n)}</b><small>Total weight, ${P().unit}${l?`. Last time ${l.w}`:''}</small></div>${stepper('w:'+x,run.weights[x],'Total weight for '+ex(x).n)}`:''}
  k.hidden=!id}
// Fills in every weight and rep box on screen, except the one being typed in.
function fillBoxes(){document.querySelectorAll('#run [data-s]').forEach(e=>{if(e===document.activeElement)return;const k=e.dataset.s,i=k.indexOf(':'),t=k.slice(0,i),id=k.slice(i+1);
  e.value=(t==='w'?run.weights[id]:t==='lw'?run.log[id]?.w:run.log[id]?.reps)??''})}
function paint(){const s=list[run.i],n=nextWork(run.i),p=prevWork(run.i),g=run.w.groups[s.g],R=$('run');
  if(beatOf(s))R.dataset.beat=1;else delete R.dataset.beat;R.dataset.p=s.k;R.className=col(s.g);R.dataset.c=s.g%5;
  $('pz').textContent=run.paused?'Resume':'Pause';
  const up=s.k==='work'?s:list[n];
  $('rg').textContent=`${g.n}, round ${up.r+1} of ${g.rounds.length}`;
  $('rh').textContent=s.k==='work'?ex(s.x).n:({ready:'Get ready',rest:'Rest',reset:g.ex.every(bare)?'Rest':'Reset weights'})[s.k];
  $('rs').textContent=s.k==='work'?count(s):s.k==='reset'?`Then ${ex(list[n].x).n}, ${count(list[n])}`:`Next: ${ex(list[n].x).n}, ${count(list[n])}`;
  $('dt').textContent=s.k==='work'?'Work':({ready:'Starts in',rest:'Rest',reset:'Reset'})[s.k];$('db').textContent=beatOf(up)?'dance':ex(up.x).time?'steady':up.reps+(side(up.x)||' reps');
  if(beatOf(s)&&$('ft').dataset.i!==String(run.i)){$('ft').innerHTML=feet('ft',0,1);$('ft').dataset.i=run.i}
  $('rc').textContent=s.k==='work'?cueOf(s):firstTime(n)?ex(list[n].x).intro:cueOf(list[n]);
  if(drawn!==run.i||s.k==='work'){drawn=run.i;const l=p>=0&&run.log[p],more=s.k==='reset'?[...new Set(g.ex)].filter(x=>x!==up.x&&!bare(x)):[],also=more.length?`<h3 style="margin-top:18px">Also in ${esc(g.n)}</h3>${more.map(x=>loadRow(x,run.weights[x])).join('')}`:'';
    $('rl').innerHTML=(s.k==='rest'||s.k==='reset')&&l&&!beatOf(list[p])?`<b>Just finished: ${esc(ex(list[p].x).n)}, round ${list[p].r+1}</b><div class="logs">${bare(list[p].x)?'':`<label>Total weight (${P().unit})${stepper('lw:'+p,l.w,'Weight lifted')}</label>`}<label>Reps done${stepper('lr:'+p,l.reps,'Reps done')}</label></div>`+also:s.k==='work'&&n>=0?`<p style="text-align:center;font-weight:600">Then ${list[run.i+1]?.k==='reset'&&!run.w.groups[list[run.i+1].g].ex.every(bare)?'reset your weights':esc(ex(list[n].x).n)}</p>`:'';if(s.k!=='work'&&beatOf(list[n]))$('rl').innerHTML+=nextFeet(n);shown=''}
  [...$('st').children].forEach((e,i)=>e.classList.toggle('on',i<=run.i));weightNow(up.x);fillBoxes();clock();if(dancing(run.w))showFeet()}
function finish(){hush();plan={};planned='';const log=Object.keys(run.log).map(Number).sort((a,b)=>a-b).map(i=>{const s=list[i],l=run.log[i];return{x:s.x,n:ex(s.x).n,g:run.w.groups[s.g].n,r:s.r,w:l.w,reps:l.reps,t:s.reps,...(run.w.groups[s.g].core?{core:1}:{})}});
  const all=Object.keys(run.log).length===list.filter(counted).length;
  const main=list.map((s,i)=>s.k==='work'&&!run.w.groups[s.g].extra?i:-1).filter(i=>i>=0);
  if(log.length){const s={id:uid(),at:Date.now(),wid:run.w.id,name:run.w.name,...(run.w.plan?{plan:run.w.plan,did:Math.min(1,main.filter(i=>run.log[i]).length/main.length),...(run.w.hard?{hard:1}:{}),...(run.w.ramp<1?{ramp:run.w.ramp}:{})}:{}),...(run.w.core&&log.some(e=>e.core)?{core:run.w.core}:{}),secs:Math.round(run.ms/1000),unit:P().unit,log,note:''};put('sessions',s);doneId=s.id;if(!run.w.plan)sel=s.wid}
  if(all){snd.done();say(w$('Workout complete. Great work.','done'))}
  closeRun(log.length?'done':home())}
const home=()=>run?.w.plan?'today':'workouts';
function closeRun(v){endBeat();run=null;Music.stop(3);for(const f in bufs)if(f!=='words')delete bufs[f];saveRun();$('run').hidden=true;$('nav').hidden=$('top').hidden=false;try{lock?.release()}catch{}lock=null;go(v)}
function pause(){if(run.paused){wakeAudio();unlock();loadVoice(run.w);run.paused=false;lastTick=checked=Date.now();run.endAt=Date.now()+run.remain;playMusic();stayAwake();if(run.remain>=list[run.i].d*1000)announce()}else{run.remain=Math.max(0,run.endAt-Date.now());run.paused=true;hush();endBeat();Music.pause();try{lock?.release()}catch{}}saveRun();paint()}
const back=()=>{if(document.visibilityState!=='visible')return;backAt=performance.now();heal(true);if(live()){stayAwake();tick()}};
document.addEventListener('visibilitychange',back);addEventListener('pageshow',e=>{if(e.persisted)back()});

/* ---------- input ---------- */
function setStep(k,v){const[t,id]=[k.slice(0,k.indexOf(':')),k.slice(k.indexOf(':')+1)];
  if(t==='w'){(live()?run.weights:plan)[id]=v;if(v==null)delete(live()?run.weights:plan)[id]}
  // Correcting a finished set also changes the next set of that exercise, unless its weight was already changed.
  if(t==='lw'){const x=list[id].x,same=(run.weights[x]??null)===run.log[id].w;run.log[id].w=v;if(same){if(v==null)delete run.weights[x];else run.weights[x]=v}}
  if(t==='lr')run.log[id].reps=v??0;
  if(live()){saveRun();paint()}}
const saveEd=()=>{put('workouts',clone(ed))};
const A={
play(){const t=today();if(!t.w.groups.length)return;planWeights(t);begin(t.w)},
add(d){const a=adds();add.on=a.includes(d.id)?a.filter(i=>i!==d.id):[...a,d.id];quietDrawNow()},
sore(){setP({sore:p0()?'':ymd()});quietDrawNow()},hurtask(){hurtAsk=!hurtAsk;quietDrawNow()},
hurt(d){hurtAsk=false;setP({hurt:d.v,settled:0});go('today')},settled(){const was=P().hurt;setP({hurt:'',settled:Date.now()});go('today');toast('Good. Weights start light again.',()=>{setP({hurt:was,settled:0});go('today')})},
tab:d=>go(d.v),jump(d){const e=$('sec'+d.i);scrollTo(0,e.offsetTop-70);e.firstChild.focus({preventScroll:true})},pick(d){sel=d.id;go('workouts')},setup(){const w=cur();sel=w.id;plan={};planned='';w.groups.forEach(g=>g.ex.forEach(x=>{const l=last(x);if(l)plan[x]=l.w}));fetchVoice(w);if(P().music==='app'){tuneIn();Music.ready(calm(w))}go('setup')},
go:()=>begin(),song(){if(run&&!run.paused&&!run.mute)Music.next()},muted(){run.mute=!run.mute;if(run.mute)Music.pause();else playMusic();showMusic();saveRun()},
hear(d){const stop=Music.only===d.id;endPreview();if(stop)return;wakeAudio();tuneIn();Music.preview(d.id)},
test(){wakeAudio();unlock();if(P().music==='app'&&!live()){endPreview();tuneIn();Music.play(false);testing=setTimeout(endPreview,12000)}snd.go();say(w$('Core tight, chest up. This is your coach. You should still hear your music.','test'))},
edit(d){ed=clone(wk(d.id));go('edit')},dup(d){ed=clone(wk(d.id));ed.id=uid();ed.name+=' copy';saveEd();sel=ed.id;go('edit')},
new(){ed=clone(STARTERS[0]);ed.id=uid();ed.name='New workout';saveEd();sel=ed.id;go('edit')},edone(){sel=ed.id;go('workouts')},
wdel(){const w=clone(ed);put('workouts',{...clone(ed),del:true});sel=null;go('workouts');toast('Workout deleted',()=>{put('workouts',w);sel=w.id;go('workouts')})},
gadd(){const g=clone(ed.groups[ed.groups.length-1]);g.n='Group '+(ed.groups.length+1);ed.groups.push(g);reEd()},gdel(d){const b=clone(ed);ed.groups.splice(d.g,1);reEd();toast('Group removed',()=>{ed=b;reEd()})},
xadd(d){ed.groups[d.g].ex.push('curl');reEd()},xdel(d){ed.groups[d.g].ex.splice(d.j,1);reEd()},xup(d){const e=ed.groups[d.g].ex,j=+d.j;[e[j-1],e[j]]=[e[j],e[j-1]];reEd()},
radd(d){const r=ed.groups[d.g].rounds;r.push({...r[r.length-1]});reEd()},rdel(d){ed.groups[d.g].rounds.splice(d.j,1);reEd()},rall(d){ed.groups.forEach(g=>g.rounds=clone(ed.groups[d.g].rounds));reEd();toast('Every group now uses these times')},
inc:(d,b)=>bump(d.k,1,b),dec:(d,b)=>bump(d.k,-1,b),
pause,next(){step(1)},back(){step(-1)},
end(){if(!run.paused)pause();const n=Object.keys(run.log).length;$('dm').textContent=n?many(n,'set')+' logged so far.':'Nothing logged yet.';$('dlg').querySelector('[data-a=endsave]').hidden=!n;$('dlg').showModal()},
endsave(){$('dlg').close();finish()},endkeep(){$('dlg').close();pause()},enddrop(){$('dlg').close();closeRun(home())},
runsave(){const n=num(draft.dist,0,1000);if(!n){$('re').textContent='Add the distance first.';$('run-dist').focus();return}
  const secs=Math.round((num(draft.h,0,99)||0)*3600+(num(draft.m,0,999)||0)*60+(num(draft.s,0,59)||0)),was=editing;
  put('runs',{id:editing||uid(),day:draft.day||ymd(),dist:n,unit:P().dist,secs,note:(draft.note||'').trim()});draft={};editing=null;saveDraft();go('runs');toast(was?'Run updated':'Run saved')},
runedit(d){const r=S.runs[d.id];editing=r.id;draft={dist:String(Math.round(far(r)*100)/100),h:r.secs>=3600?Math.floor(r.secs/3600):'',m:r.secs?Math.floor(r.secs%3600/60):'',s:r.secs?r.secs%60:'',day:r.day,note:r.note};go('runs')},
runcancel(){draft={};editing=null;saveDraft();go('runs')},
rundel(d){const r=clone(S.runs[d.id]);put('runs',{...r,del:true});if(editing===d.id){editing=null;draft={}}draw();toast('Run deleted',()=>{put('runs',r);draw()})},
undo(){$('toast').hidden=true;undo?.()},
delses(d){const s=clone(S.sessions[d.id]);put('sessions',{...s,del:true});draw();toast('Workout deleted from history',()=>{put('sessions',s);draw()})},
async backup(){const name='workout-backup-'+ymd()+'.json',f=new File([JSON.stringify({app:KEY,saved:Date.now(),data:S})],name,{type:'application/json'});
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});toast('Backup ready');return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)},
restore(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{
  const o=JSON.parse(await i.files[0].text());if(o.app!==KEY||!o.data)throw 0;let n=0;
  for(const k of KINDS)for(const[id,v]of Object.entries(o.data[k]||{}))if(v&&typeof v==='object'&&(v.u||0)>(S[k][id]?.u||0)){S[k][id]=v;n++}
  saveLocal();draw();toast(n?'Backup restored':'Everything in that backup is already here')}catch{toast('That file is not a workout backup')}};i.click()},
copy(){const q=v=>/[\t\n"]/.test(v)?'"'+String(v).replace(/"/g,'""')+'"':v;const t=['Date\tWorkout\tGroup\tExercise\tRound\tWeight\tUnit\tReps\tTarget\tNotes',...sessions().flatMap(s=>s.log.map(e=>[new Date(s.at).toLocaleDateString(),s.name,e.g,e.n,e.r+1,e.w??'',s.unit,e.reps,e.t,s.note||''].map(q).join('\t')))].join('\n');navigator.clipboard.writeText(t).then(()=>toast('Copied. Paste it into a spreadsheet.'),()=>toast('Copying was blocked in this view'))}
};
const quietDrawNow=()=>{const y=scrollY,f=document.activeElement?.id;draw();scrollTo(0,y);if(f)$(f)?.focus({preventScroll:true})};
const reEd=()=>{saveEd();const y=scrollY;draw();scrollTo(0,y)};
// Uses the box beside the button. The page behind a running workout can hold a box for the same exercise.
function bump(k,d,b){const i=b.parentElement.querySelector('input'),rep=k.startsWith('lr:'),x=k.startsWith('w:')?k.slice(2):!rep&&list[k.slice(3)].x;
  let v=num(i.value,0,2000);v=v==null?(rep?0:last(x)?.w??inc()):Math.max(0,v+d*(rep?1:inc()));i.value=v;setStep(k,v)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a]?.(b.dataset,b)});
// Weights and reps count as they are typed, so the clock moving on cannot lose them.
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.s;if(k&&(!t.value||num(t.value,0,2000)!=null))setStep(k,num(t.value,0,2000))});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.s){const v=num(t.value,0,2000);t.value=v??'';setStep(d.s,v);return}
  if(t.type==='radio'){setP({[t.name]:t.value});if(t.name==='music'){endPreview();wakeAudio();quietDrawNow()}return}
  if(d.song){const k={...P().skip};if(t.checked)delete k[d.song];else k[d.song]=1;setP({skip:k});tuneIn();showStyles();return}
  if(d.style){const k={...P().skip};for(const x of inStyle(d.style)){if(t.checked)delete k[x.id];else k[x.id]=1;document.querySelector(`[data-song="${x.id}"]`).checked=t.checked}setP({skip:k});tuneIn();showStyles();return}
  if(t.id==='mvol'){setP({mvol:+t.value});tuneIn();return}
  if(t.id==='vol'){setP({vol:+t.value});wakeAudio();snd.tick();return}
  if(!d.f)return;
  if(d.f[0]==='s'){const s=clone(S.sessions[d.id]);if(d.f==='sn')s.note=t.value;else if(d.f==='sw')t.value=s.log[d.i].w=num(t.value,0,2000);else t.value=s.log[d.i].reps=Math.round(num(t.value,0,200)??0);put('sessions',s);return}
  if(d.f==='on'||d.f==='oc'){put('exercises',{...S.exercises[d.x],[d.f==='on'?'name':'cue']:t.value.trim()||(d.f==='on'?'My exercise':'')});reEd();return}
  if(d.f==='name')ed.name=t.value.trim()||'Workout';else if(d.f==='gn')ed.groups[d.g].n=t.value.trim()||'Group';
  else if(d.f==='ready')ed.ready=Math.round(num(t.value,5,300)??20);else if(d.f==='reset')ed.reset=Math.round(num(t.value,5,900)??120);
  else if(d.f==='x'){let v=t.value;if(v==='+'){v='x'+uid();put('exercises',{id:v,name:'My exercise',cue:''})}ed.groups[d.g].ex[d.j]=v}
  else{if(d.f==='reps')delete ed.groups[d.g].reps;const r=ed.groups[d.g].rounds[d.j];r[d.f]=Math.round(num(t.value,d.f==='r'?0:d.f==='w'?5:1,900)??r[d.f])}
  reEd()});
addEventListener('keydown',e=>{if(!live()||/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)||$('dlg').open)return;if(e.key===' '){e.preventDefault();pause()}if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)});
$('dlg').addEventListener('cancel',e=>{e.preventDefault();A.endkeep()});

const h=location.hash.slice(1);if(['workouts','runs','progress','sound'].includes(h))view=h;
draw();
if(run){if(!run.paused){run.paused=true;run.remain=Math.max(1000,run.remain)}openRun();toast('Picked up where you left off. Press Resume.')}
}
