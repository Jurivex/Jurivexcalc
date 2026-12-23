'use strict';
const version='2.2.0',cacheName='jurivex-calc-'+version;
const files=['./index.html','./icon-192.png','./icon-512.png','./manifest.json',...['style.css','desk.css','calculator.js','app.js','proposal-pdf.js','extras.js','workflow-core.js','desk.js','workflows.js'].map(path=>'./'+path+'?v='+version)];
const assets=new Set(files.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('jurivex-calc-')&&k!==cacheName).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url),scope=new URL(self.registration.scope);
 if(req.method!=='GET'||url.origin!==scope.origin)return;
 if(req.mode==='navigate'&&[scope.pathname,scope.pathname+'index.html'].includes(url.pathname)){
  e.respondWith((async()=>{
   try{const res=await fetch(req);if(res.ok)return res}catch{}
   return (await caches.open(cacheName)).match('./index.html')
  })());return;
 }
 if(assets.has(url.href))e.respondWith((async()=>await (await caches.open(cacheName)).match(req)||fetch(req))());
});
