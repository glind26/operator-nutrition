const C='operator-nutrition-v23';
const F=['./','./index.html','./app.js','./training-planner.js','./sample-training-program.json','./manifest.webmanifest','./icon.svg','./strength.js','./garmin.js','./garmin-health.js','./training-load.js','./performance-tests.js','./settings.js'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(C).then(cache=>cache.addAll(F)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(Promise.all([
    caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==C).map(key=>caches.delete(key)))),
    self.clients.claim()
  ]));
});

self.addEventListener('message',event=>{
  if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;

  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  const isVersion=url.pathname.endsWith('/version.json');
  const isAppShell=request.mode==='navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname==='/' ||
    url.pathname.endsWith('/');

  if(isVersion){
    event.respondWith(fetch(request,{cache:'no-store'}));
    return;
  }

  if(isAppShell){
    event.respondWith(
      fetch(request,{cache:'no-store'}).then(response=>{
        if(response&&response.ok){
          const copy=response.clone();
          caches.open(C).then(cache=>cache.put(request,copy));
        }
        return response;
      }).catch(()=>caches.match(request).then(cached=>cached||caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached=>cached||fetch(request).then(response=>{
      if(response&&response.ok){
        const copy=response.clone();
        caches.open(C).then(cache=>cache.put(request,copy));
      }
      return response;
    }))
  );
});
