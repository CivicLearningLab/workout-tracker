// Opens the app without a signal. Network first, so updates show up; saved copy if offline.
const C='workout-v5',V='coach-voice',FILES=['./','index.html','app.js','data.js','voice.js','music.js','beat.js','manifest.webmanifest','icon-180.png','icon-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('workout-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  // Coach recordings and songs: the saved copy first, so a weak signal never delays them. A new version has a new ?v=.
  if(e.request.url.includes('/clips/')){e.respondWith((async()=>{
    const c=await caches.open(V),m=await c.match(e.request);if(m)return m;
    const r=await fetch(e.request);if(r.status===200){const k=r.clone();try{await c.delete(e.request,{ignoreSearch:true});await c.put(e.request,k)}catch{}}return r})());return}
  e.respondWith((async()=>{
    const c=await caches.open(C),stop=new AbortController(),t=setTimeout(()=>stop.abort(),4000);
    try{const r=await fetch(e.request,{signal:stop.signal});if(r.ok)c.put(e.request,r.clone());return r}
    catch(err){const m=await c.match(e.request,{ignoreSearch:true});if(m)return m;throw err}
    finally{clearTimeout(t)}
  })());
});
