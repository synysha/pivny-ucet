// App shell only: never cache Firebase requests or user photographs.
const CACHE = "tourdebeer-shell-v1";
const INDEX = new URL("index.html", self.registration.scope).href;
const ROOT = new URL(self.registration.scope);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(INDEX,{cache:"reload"}))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("tourdebeer-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request=event.request, url=new URL(request.url);
  if(request.method!=="GET"||request.mode!=="navigate"||url.origin!==ROOT.origin||!(url.pathname===ROOT.pathname||url.pathname===new URL(INDEX).pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try {
      const response=await fetch(request);
      if(!response.ok)throw Error("HTTP "+response.status);
      await cache.put(INDEX,response.clone());
      return response;
    } catch (error) {
      return (await cache.match(INDEX))||Response.error();
    }
  })());
});