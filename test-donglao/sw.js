"use strict";
/* Chỉ cache shell của trang thử này. Gói giọng 113 MB nằm ở Cache Storage
 * riêng (donglao-pack-v1) do app.js quản lý, SW không đụng vào. */
var SHELL_CACHE = "donglao-shell-v1";
var SHELL = [
  "./", "index.html", "app.js", "worker.js",
  "donglao-mt.js", "donglao-mt.wasm.b64.0","donglao-mt.wasm.b64.1","donglao-mt.wasm.b64.2","donglao-mt.wasm.b64.3","donglao-mt.wasm.b64.4","donglao-mt.wasm.b64.5","donglao-mt.wasm.b64.6", "voices.bin.b64",
  "manifest.webmanifest", "", "",
  "LICENSE-sea-g2p.txt", "NOTICE.txt"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(SHELL_CACHE).then(function (c) { return c.addAll(SHELL); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf("donglao-shell-") === 0 && k !== SHELL_CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(SHELL_CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    });
  }));
});
