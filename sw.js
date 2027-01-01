const CACHE = "ai-office-v2";
const ICONS = {
  "icon-192.png": "icon-192.png.b64",
  "icon-512.png": "icon-512.png.b64",
  "icon-maskable-512.png": "icon-maskable-512.png.b64"
};
function b64ToBytes(b64) {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function iconResponse(name) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match("./" + name);
  if (cached) return cached;
  const res = await fetch("./" + ICONS[name]);
  const bytes = b64ToBytes(await res.text());
  const png = new Response(bytes, { headers: { "Content-Type": "image/png" } });
  cache.put("./" + name, png.clone());
  return png;
}
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(["./", "./index.html", "./manifest.webmanifest", "./icon.svg"]);
    // PNG 아이콘을 미리 디코딩해 캐시에 넣어 설치 기준(192/512 PNG)을충족
    for (const name of Object.keys(ICONS)) {
      try { await iconResponse(name); } catch (err) {}
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const name = url.pathname.split("/").pop();
  if (ICONS[name]) {
    e.respondWith(iconResponse(name).catch(() => fetch(req)));
    return;
  }
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
  );
});
