const scope=new URL(self.registration.scope);
const prefix='orthotrack-shell-'+scope.pathname+'-';
const shell=new URL('./',scope);
let activeCache;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const index=await fetch(shell,{cache:'reload'});
    if(!index.ok)throw new Error('App shell is unavailable');
    const html=await index.clone().text();
    const assets=[...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(match=>match[1]);
    if(!assets.length)throw new Error('App assets are unavailable');
    const cache=await caches.open(prefix+'6be5baf3b212756c');
    await cache.addAll([...assets,'icon.svg','icon-192.png','icon-512.png','manifest.webmanifest'].map(path=>new URL(path,scope)));
    await cache.put(shell,index);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=(await caches.keys()).filter(key=>key.startsWith(prefix));
    for(const key of keys.slice(0,-1))await caches.delete(key);
    activeCache=keys.at(-1);
    await clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  if(url.pathname===shell.pathname&&event.request.mode==='navigate') {
    event.respondWith((async()=>{
      try{return await fetch(event.request);}
      catch{
        const cache=await caches.open(activeCache??(await caches.keys()).filter(key=>key.startsWith(prefix)).at(-1)??prefix+'offline');
        const index=await cache.match(shell);
        if(!index)return Response.error();
        const headers=new Headers(index.headers);
        headers.delete('Content-Length');
        headers.delete('Content-Encoding');
        return new Response((await index.text()).replace('<html','<html data-offline-shell'),{headers});
      }
    })());
    return;
  }
  if(!url.pathname.startsWith(scope.pathname+'assets/') && !['icon.svg','icon-192.png','icon-512.png','manifest.webmanifest'].includes(url.pathname.slice(scope.pathname.length)))return;
  event.respondWith(caches.match(event.request,{ignoreVary:true}).then(response=>response??fetch(event.request)));
});
