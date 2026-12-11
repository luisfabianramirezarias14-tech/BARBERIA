// Service worker: permite instalar la app y abrirla aunque haya mala señal.
var CACHE='sellos-v3';
var FILES=['./','./index.html','./style.css','./app.js','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES)}));
  self.skipWaiting();
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }));
  self.clients.claim();
});
// Primero internet (para recibir actualizaciones); si falla, usa lo guardado.
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(
    fetch(e.request).then(function(r){
      var copy=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,copy)});return r;
    }).catch(function(){return caches.match(e.request).then(function(m){return m||caches.match('./index.html')})})
  );
});
